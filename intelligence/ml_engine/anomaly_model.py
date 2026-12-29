"""Optional Isolation Forest anomaly scoring module for FraudNet AI.

Key methodological guarantees:
1. Unsupervised only: ground-truth labels are strictly barred from inputs via
   ``assert_no_label_leakage`` and ``select_model_features``.
2. Contamination assumption is explicit and documented; it positions the
   decision boundary (``decision_function == 0``) and does NOT alter relative
   path-length ordering or serve as a calibrated fraud prevalence guarantee.
3. Score direction is explicitly normalized:
   - sklearn ``decision_function(X)``: lower (negative) = more anomalous.
   - sklearn ``score_samples(X)``: lower (closer to -1) = more anomalous.
   - Output ``anomaly_score`` in ``[0, 100]``: HIGHER = more anomalous,
     monotonically mapped via training-frozen logistic scaling anchored at
     the contamination boundary (``decision_function == 0 -> 50.0``).
4. ``anomaly_score`` is NEVER a calibrated fraud probability.
5. Stability guard: if training samples < ``min_fit_accounts`` (default 15),
   the model cleanly declines fitting so deterministic graph/temporal risk
   scoring runs unblocked.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
import math
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from intelligence.contracts import assert_no_label_leakage
from intelligence.ml_engine.feature_engineering import (
    MODEL_FEATURE_COLUMNS,
    select_model_features,
)


@dataclass(frozen=True)
class IsolationForestConfig:
    """Configuration for reproducible Isolation Forest anomaly scoring."""

    n_estimators: int = 200
    max_samples: str | int = "auto"
    contamination: float | str = 0.05
    random_state: int = 42
    min_fit_accounts: int = 15
    min_scale_floor: float = 0.04


class IsolationForestAnomalyModel:
    """Wrapper around sklearn IsolationForest with strict anti-leakage & calibration."""

    def __init__(self, config: IsolationForestConfig | None = None) -> None:
        self.config = config or IsolationForestConfig()
        self.feature_columns: tuple[str, ...] = MODEL_FEATURE_COLUMNS
        self.pipeline: Pipeline | None = None
        self.is_fitted: bool = False
        self.status_reason: str = "not_fitted"
        self.train_account_count: int = 0
        self.train_scale_: float = 0.08
        self.train_neg_df_summary_: dict[str, float] = {}

    def fit(self, feature_df: pd.DataFrame) -> "IsolationForestAnomalyModel":
        """Fit scaler + Isolation Forest strictly on unlabeled feature columns."""
        assert_no_label_leakage(feature_df, context="IsolationForest.fit")
        x_df = select_model_features(feature_df)
        n_rows = len(x_df)
        self.train_account_count = int(n_rows)

        if n_rows < self.config.min_fit_accounts:
            self.pipeline = None
            self.is_fitted = False
            self.status_reason = (
                f"insufficient_accounts_for_ml ({n_rows} < {self.config.min_fit_accounts}); "
                "falling back to deterministic risk scoring"
            )
            return self

        # Check for completely degenerate zero-variance input.
        col_stds = x_df.std(axis=0, ddof=0)
        if float(col_stds.max()) <= 1e-12:
            self.pipeline = None
            self.is_fitted = False
            self.status_reason = "degenerate_zero_variance_features; deterministic fallback active"
            return self

        # Ensure contamination stays valid for small sample counts.
        contamination = self.config.contamination
        if isinstance(contamination, float):
            if not (0.0 < contamination <= 0.5):
                raise ValueError(f"contamination must be in (0, 0.5], got {contamination}")

        pipe = Pipeline(
            steps=[
                ("scaler", StandardScaler()),
                (
                    "isolation_forest",
                    IsolationForest(
                        n_estimators=self.config.n_estimators,
                        max_samples=self.config.max_samples,
                        contamination=contamination,
                        random_state=self.config.random_state,
                        n_jobs=1,
                    ),
                ),
            ]
        )
        pipe.fit(x_df.to_numpy(dtype=np.float64))

        raw_df_train = pipe.decision_function(x_df.to_numpy(dtype=np.float64))
        neg_df_train = -raw_df_train

        iqr = float(np.percentile(neg_df_train, 75) - np.percentile(neg_df_train, 25)) / 1.349
        std_val = float(np.std(neg_df_train, ddof=0))
        self.train_scale_ = max(self.config.min_scale_floor, std_val, iqr)
        self.train_neg_df_summary_ = {
            "min": round(float(np.min(neg_df_train)), 6),
            "p25": round(float(np.percentile(neg_df_train, 25)), 6),
            "p50": round(float(np.percentile(neg_df_train, 50)), 6),
            "p75": round(float(np.percentile(neg_df_train, 75)), 6),
            "p95": round(float(np.percentile(neg_df_train, 95)), 6),
            "max": round(float(np.max(neg_df_train)), 6),
            "scale": round(self.train_scale_, 6),
        }
        self.pipeline = pipe
        self.is_fitted = True
        self.status_reason = "fitted_successfully"
        return self

    def score_features(self, feature_df: pd.DataFrame) -> pd.DataFrame:
        """Score accounts reproducibly; returns raw & [0, 100] inverted anomaly scores.

        Returned DataFrame columns:
        - ``account_id``
        - ``anomaly_score`` (float in ``[0, 100]``, higher = more anomalous; NaN if unfitted)
        - ``raw_decision_function`` (sklearn decision_function; negative = more anomalous)
        - ``raw_path_anomaly_index`` (-score_samples in ``(0, 1]``; higher = shorter path)
        - ``is_isolation_outlier`` (bool, sklearn ``predict == -1`` under contamination)
        - ``is_calibrated_probability`` (always ``False``)
        """
        assert_no_label_leakage(feature_df, context="IsolationForest.score_features")

        if feature_df.empty:
            return pd.DataFrame(
                columns=[
                    "account_id",
                    "anomaly_score",
                    "raw_decision_function",
                    "raw_path_anomaly_index",
                    "is_isolation_outlier",
                    "is_calibrated_probability",
                ]
            )

        if "account_id" not in feature_df.columns:
            raise KeyError("feature_df must include 'account_id' column.")

        if not self.is_fitted or self.pipeline is None:
            return pd.DataFrame(
                {
                    "account_id": feature_df["account_id"].astype(str).tolist(),
                    "anomaly_score": [float("nan")] * len(feature_df),
                    "raw_decision_function": [float("nan")] * len(feature_df),
                    "raw_path_anomaly_index": [float("nan")] * len(feature_df),
                    "is_isolation_outlier": [False] * len(feature_df),
                    "is_calibrated_probability": [False] * len(feature_df),
                }
            )

        x_df = select_model_features(feature_df)
        x_np = x_df.to_numpy(dtype=np.float64)

        raw_df = self.pipeline.decision_function(x_np)
        raw_path = -self.pipeline.score_samples(x_np)
        preds = self.pipeline.predict(x_np)

        neg_df = -raw_df
        z = np.clip(neg_df / self.train_scale_, -20.0, 20.0)
        bounded_scores = 100.0 / (1.0 + np.exp(-z))
        bounded_scores = np.clip(bounded_scores, 0.0, 100.0)

        return pd.DataFrame(
            {
                "account_id": feature_df["account_id"].astype(str).tolist(),
                "anomaly_score": [round(float(v), 4) for v in bounded_scores],
                "raw_decision_function": [round(float(v), 6) for v in raw_df],
                "raw_path_anomaly_index": [round(float(v), 6) for v in raw_path],
                "is_isolation_outlier": [bool(p == -1) for p in preds],
                "is_calibrated_probability": [False] * len(feature_df),
            }
        )

    def metadata(self) -> dict[str, Any]:
        """Return auditable documentation of model state, direction, and assumptions."""
        return {
            "model_type": "IsolationForest",
            "is_fitted": self.is_fitted,
            "status_reason": self.status_reason,
            "train_account_count": self.train_account_count,
            "feature_count": len(self.feature_columns),
            "feature_columns": list(self.feature_columns),
            "config": asdict(self.config),
            "score_direction": {
                "raw_decision_function": "lower_or_negative_is_more_anomalous",
                "raw_path_anomaly_index": "higher_is_more_anomalous (-score_samples)",
                "anomaly_score_0_100": "higher_is_more_anomalous (logistic(-decision_function / train_scale) * 100)",
            },
            "contamination_assumption": (
                f"Configured contamination={self.config.contamination!r} places the unsupervised "
                "decision_function == 0.0 boundary (anomaly_score == 50.0) assuming that fraction "
                "of training accounts are structural outliers. It does not change relative anomaly "
                "ranking and is NOT a calibrated fraud probability."
            ),
            "is_calibrated_probability": False,
            "train_neg_decision_summary": self.train_neg_df_summary_,
        }

    def save(self, path: str | Path) -> Path:
        """Persist fitted model wrapper via joblib."""
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self, out)
        return out

    @classmethod
    def load(cls, path: str | Path) -> "IsolationForestAnomalyModel":
        """Load persisted IsolationForestAnomalyModel wrapper."""
        obj = joblib.load(Path(path))
        if not isinstance(obj, cls):
            raise TypeError(f"Loaded artifact is {type(obj).__name__}, expected {cls.__name__}")
        return obj

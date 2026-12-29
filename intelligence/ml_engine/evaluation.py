"""Honest evaluation pipeline for FraudNet AI Member 3 (Deterministic + Hybrid ML).

Produces:
1. Minimum Test Matrix pass/fail verification (including hard-negative merchants,
   payroll aggregators, empty dataset, and bad CSV rejection checks).
2. Time-aware synthetic benchmark metrics comparing:
   - Naive degree-only baseline (why high-degree merchants cause false alarms)
   - Member 3 deterministic graph + temporal risk engine
   - Member 3 hybrid engine (deterministic + Isolation Forest fit ONLY on T_train)
3. Metrics reported honestly:
   - Precision, Recall, F1, PR-AUC (Average Precision), TP/FP/TN/FN, class imbalance
     context (positive count, prevalence), and hard-negative false-positive count.
   - Explicit disclosure that the benchmark is synthetic and Isolation Forest scores
     are structural anomaly indices, NOT calibrated fraud probabilities.
"""

from __future__ import annotations

from dataclasses import dataclass
import io
import json
from pathlib import Path
from typing import Any, Mapping, Sequence

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, precision_recall_fscore_support

from intelligence.contracts import (
    SchemaValidationError,
    assert_no_label_leakage,
    normalize_transactions,
)
from intelligence.ml_engine.anomaly_model import (
    IsolationForestAnomalyModel,
    IsolationForestConfig,
)
from intelligence.ml_engine.feature_engineering import extract_account_features
from intelligence.ml_engine.synthetic_benchmark import (
    build_minimum_matrix_fixtures,
    generate_time_split_synthetic_benchmark,
)
from risk_engine.explainer import build_detection_response_payload
from risk_engine.scorer import RiskConfig, score_accounts


@dataclass(frozen=True)
class EvalConfig:
    """Configuration for evaluation thresholds and time-split benchmark."""

    alert_threshold: float = 40.0
    high_priority_threshold: float = 70.0
    naive_degree_threshold: int = 8
    seed: int = 42
    contamination: float = 0.08


def compute_classification_metrics(
    y_true: Sequence[int],
    scores: Sequence[float],
    *,
    threshold: float = 40.0,
) -> dict[str, Any]:
    """Compute imbalance-aware classification metrics (never accuracy alone)."""
    yt = np.asarray(y_true, dtype=int)
    sc = np.asarray(scores, dtype=float)
    if len(yt) == 0:
        return {
            "total_accounts": 0,
            "positive_count": 0,
            "negative_count": 0,
            "positive_prevalence": 0.0,
            "threshold": threshold,
            "precision": 0.0,
            "recall": 0.0,
            "f1": 0.0,
            "pr_auc": 0.0,
            "tp": 0,
            "fp": 0,
            "tn": 0,
            "fn": 0,
        }

    preds = (sc >= threshold).astype(int)
    prec, rec, f1, _ = precision_recall_fscore_support(
        yt, preds, average="binary", zero_division=0.0
    )
    tp = int(np.sum((yt == 1) & (preds == 1)))
    fp = int(np.sum((yt == 0) & (preds == 1)))
    tn = int(np.sum((yt == 0) & (preds == 0)))
    fn = int(np.sum((yt == 1) & (preds == 0)))

    pos = int(np.sum(yt == 1))
    neg = int(np.sum(yt == 0))
    if pos == 0 or pos == len(yt):
        pr_auc = 0.0
    else:
        pr_auc = float(average_precision_score(yt, sc))

    return {
        "total_accounts": int(len(yt)),
        "positive_count": pos,
        "negative_count": neg,
        "positive_prevalence": round(float(pos / len(yt)), 4),
        "threshold": float(threshold),
        "precision": round(float(prec), 4),
        "recall": round(float(rec), 4),
        "f1": round(float(f1), 4),
        "pr_auc": round(pr_auc, 4),
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
    }


def evaluate_minimum_test_matrix(
    *,
    alert_threshold: float = 40.0,
    ml_model: IsolationForestAnomalyModel | None = None,
) -> dict[str, Any]:
    """Run and verify every scenario case in the FraudNet AI Minimum Test Matrix."""
    fixtures = build_minimum_matrix_fixtures()
    cases: list[dict[str, Any]] = []

    for name, fx in fixtures.items():
        feat_df = extract_account_features(fx.transactions)
        assert_no_label_leakage(feat_df, context=f"matrix_{name}")
        risks = score_accounts(feat_df, fx.evidence, ml_model=ml_model)
        risk_map = {r["account_id"]: r for r in risks}

        flagged = sorted(
            r["account_id"] for r in risks if float(r["risk_score"]) >= alert_threshold
        )
        expected_flagged_ok = all(
            float(risk_map[acc]["risk_score"]) >= alert_threshold
            for acc in fx.expected_flagged_accounts
        )
        expected_clean_ok = all(
            float(risk_map[acc]["risk_score"]) < alert_threshold
            for acc in fx.expected_clean_accounts
        )
        evidence_preserved_ok = all(
            risk_map[acc]["evidence_count"] >= 1
            and len(risk_map[acc]["supporting_transaction_ids"]) >= 1
            for acc in fx.expected_flagged_accounts
        )
        passed = bool(expected_flagged_ok and expected_clean_ok and evidence_preserved_ok)

        focus_accounts = list(fx.expected_flagged_accounts) + list(fx.expected_clean_accounts)
        sample_scores = {
            acc: {
                "risk_score": risk_map[acc]["risk_score"],
                "risk_band": risk_map[acc]["risk_band"],
                "pattern_types": risk_map[acc]["pattern_types"],
                "mitigation_notes": risk_map[acc]["mitigation_notes"],
            }
            for acc in focus_accounts
            if acc in risk_map
        }

        cases.append(
            {
                "case": name,
                "description": fx.description,
                "passed": passed,
                "flagged_accounts": flagged,
                "sample_account_scores": sample_scores,
            }
        )

    # Edge case: Empty dataset (headers only, 0 rows)
    empty_csv = "transaction_id,timestamp,source_account,destination_account,amount,currency,dataset_source\n"
    empty_df = pd.read_csv(io.StringIO(empty_csv))
    empty_feats = extract_account_features(empty_df)
    empty_risks = score_accounts(empty_feats, [], ml_model=ml_model)
    empty_payload = build_detection_response_payload(empty_risks, [])
    empty_passed = (
        len(empty_risks) == 0
        and len(empty_payload["alerts"]) == 0
        and empty_payload["summary"]["status"] == "empty_dataset"
    )
    cases.append(
        {
            "case": "empty_dataset",
            "description": "Valid CSV with headers and zero transaction rows produces clean empty state.",
            "passed": bool(empty_passed),
            "flagged_accounts": [],
            "sample_account_scores": {"summary_status": empty_payload["summary"]["status"]},
        }
    )

    # Edge case: Bad CSV (missing column, invalid timestamp, non-positive amount)
    bad_inputs = {
        "missing_column": pd.DataFrame([{"transaction_id": "X1", "amount": 50.0}]),
        "invalid_timestamp": pd.DataFrame(
            [
                {
                    "transaction_id": "X2",
                    "timestamp": "not-a-timestamp",
                    "source_account": "A",
                    "destination_account": "B",
                    "amount": 50.0,
                    "currency": "USD",
                }
            ]
        ),
        "negative_amount": pd.DataFrame(
            [
                {
                    "transaction_id": "X3",
                    "timestamp": "2026-12-20T10:00:00Z",
                    "source_account": "A",
                    "destination_account": "B",
                    "amount": -25.0,
                    "currency": "USD",
                }
            ]
        ),
    }
    bad_rejected: dict[str, bool] = {}
    for bname, bdf in bad_inputs.items():
        try:
            normalize_transactions(bdf)
            bad_rejected[bname] = False
        except SchemaValidationError:
            bad_rejected[bname] = True
    cases.append(
        {
            "case": "bad_csv",
            "description": "Missing required column, invalid timestamp, and negative amount raise SchemaValidationError cleanly.",
            "passed": all(bad_rejected.values()),
            "flagged_accounts": [],
            "sample_account_scores": bad_rejected,
        }
    )

    passed_count = sum(1 for c in cases if c["passed"])
    return {
        "is_synthetic_benchmark": True,
        "total_cases": len(cases),
        "passed_cases": passed_count,
        "pass_rate": round(passed_count / len(cases), 4) if cases else 0.0,
        "cases": cases,
    }


def run_time_aware_benchmark(
    config: EvalConfig | None = None,
    *,
    risk_config: RiskConfig | None = None,
) -> dict[str, Any]:
    """Evaluate Naive Degree vs Deterministic vs Hybrid IsolationForest on time-split data."""
    cfg = config or EvalConfig()
    r_cfg = risk_config or RiskConfig(
        medium_threshold=cfg.alert_threshold,
        high_threshold=cfg.high_priority_threshold,
    )
    bundle = generate_time_split_synthetic_benchmark(seed=cfg.seed)

    train_tx = bundle["train"]["transactions"]
    test_tx = bundle["test"]["transactions"]
    test_ev = bundle["test"]["evidence"]
    test_labels = bundle["test"]["account_labels"]

    # Extract strictly unlabeled feature tables separately per time window (zero temporal leakage).
    train_features = extract_account_features(train_tx)
    test_features = extract_account_features(test_tx)
    assert_no_label_leakage(train_features, context="eval_train_features")
    assert_no_label_leakage(test_features, context="eval_test_features")

    # Fit Isolation Forest strictly on T_train unlabeled features.
    if_model = IsolationForestAnomalyModel(
        IsolationForestConfig(
            contamination=cfg.contamination,
            random_state=cfg.seed,
        )
    ).fit(train_features)

    # Deterministic scoring on T_test (ML disabled)
    det_risks = score_accounts(test_features, test_ev, ml_model=None, config=r_cfg)
    # Hybrid scoring on T_test (using T_train-fitted Isolation Forest)
    hyb_risks = score_accounts(test_features, test_ev, ml_model=if_model, config=r_cfg)

    det_map = {r["account_id"]: r for r in det_risks}
    hyb_map = {r["account_id"]: r for r in hyb_risks}
    feat_map = {r["account_id"]: r for r in test_features.to_dict(orient="records")}

    eval_rows: list[dict[str, Any]] = []
    for rec in test_labels.to_dict(orient="records"):
        acc = str(rec["account_id"])
        y = int(rec["account_label"])
        tag = str(rec["scenario_tag"])
        f_row = feat_map.get(acc, {})
        uniq_deg = int(f_row.get("unique_total_counterparties", 0))
        naive_score = float(min(100.0, uniq_deg * (cfg.alert_threshold / max(1, cfg.naive_degree_threshold))))
        det_r = det_map[acc]
        hyb_r = hyb_map[acc]
        eval_rows.append(
            {
                "account_id": acc,
                "ground_truth_label": y,
                "scenario_tag": tag,
                "unique_total_counterparties": uniq_deg,
                "naive_degree_score": round(naive_score, 2),
                "deterministic_score": det_r["deterministic_score"],
                "hybrid_score": hyb_r["risk_score"],
                "anomaly_score": hyb_r["anomaly_score"],
                "risk_band_hybrid": hyb_r["risk_band"],
                "explanation_hybrid": hyb_r["explanation"],
                "mitigation_notes": hyb_r["mitigation_notes"],
            }
        )

    eval_df = pd.DataFrame(eval_rows)
    y_true = eval_df["ground_truth_label"].tolist()

    naive_metrics = compute_classification_metrics(
        y_true, eval_df["naive_degree_score"].tolist(), threshold=cfg.alert_threshold
    )
    if_only_scores = [float(v) if v is not None else 0.0 for v in eval_df["anomaly_score"].tolist()]
    if_only_metrics = compute_classification_metrics(
        y_true, if_only_scores, threshold=60.0
    )
    det_metrics = compute_classification_metrics(
        y_true, eval_df["deterministic_score"].tolist(), threshold=cfg.alert_threshold
    )
    hyb_metrics = compute_classification_metrics(
        y_true, eval_df["hybrid_score"].tolist(), threshold=cfg.alert_threshold
    )
    hyb_high_metrics = compute_classification_metrics(
        y_true, eval_df["hybrid_score"].tolist(), threshold=cfg.high_priority_threshold
    )

    # Hard-negative control summary (legitimate merchants + payrolls)
    hard_neg_df = eval_df[
        eval_df["scenario_tag"].isin(["legit_high_volume_merchant", "legit_payroll_aggregator"])
    ].copy()
    hard_neg_summary = {
        "hard_negative_account_count": int(len(hard_neg_df)),
        "naive_degree_false_positives": int(
            (hard_neg_df["naive_degree_score"] >= cfg.alert_threshold).sum()
        ),
        "isolation_forest_only_false_positives_at_60": int(
            (hard_neg_df["anomaly_score"].fillna(0.0) >= 60.0).sum()
        ),
        "deterministic_false_positives": int(
            (hard_neg_df["deterministic_score"] >= cfg.alert_threshold).sum()
        ),
        "hybrid_false_positives": int(
            (hard_neg_df["hybrid_score"] >= cfg.alert_threshold).sum()
        ),
        "examples": hard_neg_df[
            [
                "account_id",
                "scenario_tag",
                "unique_total_counterparties",
                "naive_degree_score",
                "deterministic_score",
                "hybrid_score",
                "anomaly_score",
                "risk_band_hybrid",
                "mitigation_notes",
            ]
        ].to_dict(orient="records"),
    }

    # Detailed false-positive / false-negative audit lists (if any exist)
    fp_examples = eval_df[
        (eval_df["ground_truth_label"] == 0) & (eval_df["hybrid_score"] >= cfg.alert_threshold)
    ][["account_id", "scenario_tag", "hybrid_score", "explanation_hybrid"]].to_dict(orient="records")
    fn_examples = eval_df[
        (eval_df["ground_truth_label"] == 1) & (eval_df["hybrid_score"] < cfg.alert_threshold)
    ][["account_id", "scenario_tag", "hybrid_score", "explanation_hybrid"]].to_dict(orient="records")

    matrix_results = evaluate_minimum_test_matrix(
        alert_threshold=cfg.alert_threshold, ml_model=if_model
    )

    return {
        "benchmark_disclaimer": (
            "SYNTHETIC BENCHMARK ONLY: All datasets, pattern fixtures, and metrics are "
            "synthetically generated to validate detection logic and false-positive mitigation; "
            "they do not claim real-world banking fraud prevalence or production accuracy."
        ),
        "split_metadata": {
            "split_timestamp_utc": bundle["split_timestamp_utc"],
            "train_transaction_count": int(len(train_tx)),
            "train_account_count": int(len(train_features)),
            "test_transaction_count": int(len(test_tx)),
            "test_account_count": int(len(test_features)),
            "label_separation": "strictly_account_level_separate_from_features",
        },
        "isolation_forest_metadata": if_model.metadata(),
        "minimum_test_matrix": matrix_results,
        "time_split_models": {
            "naive_degree_baseline": naive_metrics,
            "isolation_forest_unsupervised_only_at_60": if_only_metrics,
            "deterministic_risk_engine": det_metrics,
            "hybrid_risk_engine_medium_cutoff": hyb_metrics,
            "hybrid_risk_engine_high_cutoff": hyb_high_metrics,
        },
        "hard_negative_controls": hard_neg_summary,
        "false_positives_hybrid": fp_examples,
        "false_negatives_hybrid": fn_examples,
    }


def evaluate_predictions(
    account_risks: Sequence[Mapping[str, Any]],
    account_labels: pd.DataFrame | Sequence[Mapping[str, Any]],
    *,
    threshold: float = 40.0,
) -> dict[str, Any]:
    """Reusable evaluator for arbitrary M1/M2/M3 run outputs against account-level labels."""
    lbl_df = (
        account_labels.copy()
        if isinstance(account_labels, pd.DataFrame)
        else pd.DataFrame(list(account_labels))
    )
    if lbl_df.empty:
        return compute_classification_metrics([], [], threshold=threshold)

    label_col = next(
        (c for c in ("ground_truth_label", "account_label", "label") if c in lbl_df.columns),
        None,
    )
    if label_col is None or "account_id" not in lbl_df.columns:
        raise SchemaValidationError(
            "account_labels must include 'account_id' and an account-level label column."
        )

    score_map = {str(r["account_id"]): float(r["risk_score"]) for r in account_risks}
    y_true = [int(v) for v in lbl_df[label_col].tolist()]
    scores = [score_map.get(str(acc), 0.0) for acc in lbl_df["account_id"].tolist()]
    return compute_classification_metrics(y_true, scores, threshold=threshold)


def save_benchmark_artifacts(
    report: Mapping[str, Any],
    output_dir: str | Path = "data/synthetic_benchmark",
) -> dict[str, str]:
    """Persist benchmark datasets and evaluation summary JSON for reproducible demos/slides."""
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)

    bundle = generate_time_split_synthetic_benchmark(seed=42)
    train_csv = out_path / "synthetic_train_transactions.csv"
    test_csv = out_path / "synthetic_test_transactions.csv"
    test_labels_csv = out_path / "synthetic_test_account_labels.csv"
    test_ev_json = out_path / "synthetic_test_evidence.json"
    eval_json = out_path / "evaluation_report.json"

    bundle["train"]["transactions"].to_csv(train_csv, index=False)
    bundle["test"]["transactions"].to_csv(test_csv, index=False)
    bundle["test"]["account_labels"].to_csv(test_labels_csv, index=False)
    test_ev_json.write_text(json.dumps(bundle["test"]["evidence"], indent=2), encoding="utf-8")
    eval_json.write_text(json.dumps(report, indent=2), encoding="utf-8")

    return {
        "train_transactions_csv": str(train_csv),
        "test_transactions_csv": str(test_csv),
        "test_account_labels_csv": str(test_labels_csv),
        "test_evidence_json": str(test_ev_json),
        "evaluation_report_json": str(eval_json),
    }

"""Tests for IsolationForestAnomalyModel: stability, score direction, batch invariance."""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import pytest

from intelligence.contracts import LabelLeakageError
from intelligence.ml_engine.anomaly_model import (
    IsolationForestAnomalyModel,
    IsolationForestConfig,
)
from intelligence.ml_engine.feature_engineering import extract_account_features
from intelligence.ml_engine.synthetic_benchmark import generate_time_split_synthetic_benchmark


def test_min_account_stability_guard_falls_back_gracefully():
    txs = [
        {
            "transaction_id": f"S_{i}",
            "timestamp": f"2026-12-20T10:0{i}:00Z",
            "source_account": f"A{i}",
            "destination_account": f"B{i}",
            "amount": 100.0 + i,
            "currency": "USD",
        }
        for i in range(4)
    ]
    feats = extract_account_features(txs)
    model = IsolationForestAnomalyModel(IsolationForestConfig(min_fit_accounts=15)).fit(feats)
    assert model.is_fitted is False
    assert "insufficient_accounts_for_ml" in model.status_reason

    scores = model.score_features(feats)
    assert len(scores) == len(feats)
    assert scores["anomaly_score"].isna().all()
    assert (scores["is_calibrated_probability"] == False).all()  # noqa: E712


def test_anomaly_score_direction_reproducibility_and_batch_invariance(tmp_path: Path):
    bundle = generate_time_split_synthetic_benchmark(seed=42)
    train_feats = extract_account_features(bundle["train"]["transactions"])
    test_feats = extract_account_features(bundle["test"]["transactions"])
    test_labels = bundle["test"]["account_labels"].set_index("account_id")

    m1 = IsolationForestAnomalyModel(IsolationForestConfig(random_state=42)).fit(train_feats)
    m2 = IsolationForestAnomalyModel(IsolationForestConfig(random_state=42)).fit(train_feats)
    assert m1.is_fitted is True

    s1 = m1.score_features(test_feats)
    s2 = m2.score_features(test_feats)
    pd.testing.assert_frame_equal(s1, s2)

    # Batch-size invariance: scoring a single account row equals scoring in full batch.
    single_score = m1.score_features(test_feats.iloc[[0]]).iloc[0]["anomaly_score"]
    assert single_score == pytest.approx(float(s1.iloc[0]["anomaly_score"]), abs=1e-6)

    # Verify direction consistency: lower raw_decision_function -> higher anomaly_score.
    merged = s1.set_index("account_id").join(test_labels)
    normal_mean = merged.loc[merged["scenario_tag"] == "normal_p2p", "anomaly_score"].mean()
    mule_mean = merged.loc[merged["account_label"] == 1, "anomaly_score"].mean()
    assert mule_mean > normal_mean

    # Never report calibrated fraud probability.
    assert (s1["is_calibrated_probability"] == False).all()  # noqa: E712
    assert m1.metadata()["is_calibrated_probability"] is False

    # Leakage guard on fit and score.
    leaked = train_feats.copy()
    leaked["label"] = 0
    with pytest.raises(LabelLeakageError):
        IsolationForestAnomalyModel().fit(leaked)

    # Save / load roundtrip.
    model_path = m1.save(tmp_path / "if_model.joblib")
    loaded = IsolationForestAnomalyModel.load(model_path)
    s_loaded = loaded.score_features(test_feats)
    pd.testing.assert_frame_equal(s1, s_loaded)

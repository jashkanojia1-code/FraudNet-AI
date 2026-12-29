"""Tests for Minimum Test Matrix and honest time-aware synthetic benchmark."""

from __future__ import annotations

import pandas as pd

from intelligence.ml_engine.evaluation import (
    EvalConfig,
    evaluate_minimum_test_matrix,
    evaluate_predictions,
    run_time_aware_benchmark,
)
from intelligence.ml_engine.synthetic_benchmark import generate_time_split_synthetic_benchmark


def test_minimum_test_matrix_passes_all_cases():
    matrix = evaluate_minimum_test_matrix()
    assert matrix["is_synthetic_benchmark"] is True
    assert matrix["pass_rate"] == 1.0
    assert matrix["passed_cases"] == matrix["total_cases"]


def test_time_split_benchmark_no_temporal_overlap_and_mitigates_hard_negatives():
    bundle = generate_time_split_synthetic_benchmark(seed=42)
    train_ts = pd.to_datetime(bundle["train"]["transactions"]["timestamp"], utc=True)
    test_ts = pd.to_datetime(bundle["test"]["transactions"]["timestamp"], utc=True)
    assert train_ts.max() < test_ts.min()

    train_accs = set(bundle["train"]["account_labels"]["account_id"])
    test_accs = set(bundle["test"]["account_labels"]["account_id"])
    assert train_accs.isdisjoint(test_accs)

    report = run_time_aware_benchmark(EvalConfig(seed=42))
    assert "SYNTHETIC BENCHMARK ONLY" in report["benchmark_disclaimer"]

    models = report["time_split_models"]
    naive = models["naive_degree_baseline"]
    if_only = models["isolation_forest_unsupervised_only_at_60"]
    hybrid = models["hybrid_risk_engine_medium_cutoff"]

    # Both naive degree and unsupervised Isolation Forest alone produce false positives
    # on high-volume legitimate merchants/payrolls; Member 3 guards eliminate them cleanly.
    controls = report["hard_negative_controls"]
    assert controls["naive_degree_false_positives"] > 0
    assert controls["isolation_forest_only_false_positives_at_60"] > 0
    assert controls["deterministic_false_positives"] == 0
    assert controls["hybrid_false_positives"] == 0

    assert hybrid["precision"] >= 0.90
    assert hybrid["recall"] >= 0.90
    assert hybrid["pr_auc"] >= 0.90
    assert hybrid["precision"] > naive["precision"]
    assert hybrid["precision"] > if_only["precision"]


def test_evaluate_predictions_empty_and_valid():
    empty_metrics = evaluate_predictions([], [])
    assert empty_metrics["total_accounts"] == 0
    assert empty_metrics["f1"] == 0.0

    sample_risks = [
        {"account_id": "A", "risk_score": 85.0},
        {"account_id": "B", "risk_score": 12.0},
    ]
    sample_labels = [
        {"account_id": "A", "account_label": 1},
        {"account_id": "B", "account_label": 0},
    ]
    res = evaluate_predictions(sample_risks, sample_labels, threshold=40.0)
    assert res["precision"] == 1.0
    assert res["recall"] == 1.0
    assert res["f1"] == 1.0
    assert res["pr_auc"] == 1.0

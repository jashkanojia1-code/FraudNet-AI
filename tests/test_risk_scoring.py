"""Tests for deterministic + hybrid risk scoring and hard-negative mitigation."""

from __future__ import annotations

import pytest

from intelligence.ml_engine.anomaly_model import IsolationForestAnomalyModel, IsolationForestConfig
from intelligence.ml_engine.feature_engineering import extract_account_features
from intelligence.ml_engine.synthetic_benchmark import (
    build_minimum_matrix_fixtures,
    generate_time_split_synthetic_benchmark,
)
from risk_engine.explainer import build_detection_response_payload
from risk_engine.scorer import RiskConfig, assign_risk_band, score_accounts


def test_risk_band_boundaries():
    assert assign_risk_band(0.0) == "LOW"
    assert assign_risk_band(39.99) == "LOW"
    assert assign_risk_band(40.0) == "MEDIUM"
    assert assign_risk_band(69.99) == "MEDIUM"
    assert assign_risk_band(70.0) == "HIGH"
    assert assign_risk_band(100.0) == "HIGH"


def test_score_accounts_two_arg_contract_and_evidence_visibility():
    fixtures = build_minimum_matrix_fixtures()
    fx = fixtures["fan_in"]
    feats = extract_account_features(fx.transactions)

    # Must work strictly with the 2 positional arguments from the kickoff interface.
    risks = score_accounts(feats, fx.evidence)
    assert len(risks) == len(feats)
    by_acc = {r["account_id"]: r for r in risks}

    mule = by_acc["BANK1:MULE_FANIN"]
    assert 70.0 <= mule["risk_score"] <= 100.0
    assert mule["risk_band"] == "HIGH"
    assert mule["scoring_mode"] == "deterministic_only"
    assert mule["is_calibrated_probability"] is False
    assert set(mule["pattern_types"]) == {"fan_in", "rapid_forwarding"}
    assert mule["evidence_count"] == 2
    assert "FI_TX_FWD" in mule["supporting_transaction_ids"]
    assert "FI_TX_1" in mule["supporting_transaction_ids"]
    assert len(mule["matched_evidence"]) == 2
    assert "fan in" in mule["explanation"].lower()


def test_hard_negative_merchant_and_payroll_stay_low_even_with_noisy_degree_evidence():
    fixtures = build_minimum_matrix_fixtures()
    for name, acct_id in [
        ("legitimate_high_volume_merchant", "BANK1:MERCHANT_COFFEE"),
        ("legitimate_payroll_aggregator", "BANK1:PAYROLL_ACCT"),
    ]:
        fx = fixtures[name]
        feats = extract_account_features(fx.transactions)

        # Case 1: Clean (no evidence)
        clean_risk = {r["account_id"]: r for r in score_accounts(feats, [])}[acct_id]
        assert clean_risk["risk_score"] < 40.0
        assert clean_risk["risk_band"] == "LOW"

        # Case 2: Noisy degree-only fan_in / fan_out evidence injected
        noisy_risk = {r["account_id"]: r for r in score_accounts(feats, fx.evidence)}[acct_id]
        assert noisy_risk["risk_score"] < 40.0
        assert noisy_risk["risk_band"] == "LOW"
        assert len(noisy_risk["mitigation_notes"]) >= 1


def test_hybrid_ml_preserves_deterministic_alerts_and_never_escalates_merchants():
    bundle = generate_time_split_synthetic_benchmark(seed=42)
    train_feats = extract_account_features(bundle["train"]["transactions"])
    if_model = IsolationForestAnomalyModel(
        IsolationForestConfig(contamination=0.08, random_state=42)
    ).fit(train_feats)

    fixtures = build_minimum_matrix_fixtures()

    # Deterministic alert must not be suppressed below MEDIUM by ML.
    fi_fx = fixtures["fan_in"]
    fi_feats = extract_account_features(fi_fx.transactions)
    fi_hybrid = {
        r["account_id"]: r for r in score_accounts(fi_feats, fi_fx.evidence, ml_model=if_model)
    }["BANK1:MULE_FANIN"]
    assert fi_hybrid["scoring_mode"] == "hybrid"
    assert fi_hybrid["risk_score"] >= 40.0

    # Steady merchant must stay LOW even with Isolation Forest enabled + noisy fan_in evidence.
    m_fx = fixtures["legitimate_high_volume_merchant"]
    m_feats = extract_account_features(m_fx.transactions)
    m_hybrid = {
        r["account_id"]: r for r in score_accounts(m_feats, m_fx.evidence, ml_model=if_model)
    }["BANK1:MERCHANT_COFFEE"]
    assert m_hybrid["risk_score"] < 40.0
    assert m_hybrid["risk_band"] == "LOW"

    # Unsupervised anomaly alone without graph evidence cannot trigger HIGH alert.
    m_no_ev = {
        r["account_id"]: r for r in score_accounts(m_feats, [], ml_model=if_model)
    }["BANK1:MERCHANT_COFFEE"]
    assert m_no_ev["risk_score"] < 40.0

    # API response shape check
    payload = build_detection_response_payload(
        score_accounts(fi_feats, fi_fx.evidence, ml_model=if_model),
        fi_fx.evidence,
        networks=[{"network_id": "NET_1", "accounts": ["BANK1:MULE_FANIN"]}],
    )
    assert set(payload.keys()) == {"networks", "alerts", "summary"}
    assert payload["summary"]["alert_count"] >= 1
    assert payload["alerts"][0]["is_calibrated_probability"] is False


def test_evidence_only_account_not_in_features_handled_gracefully():
    ev = [
        {
            "pattern_type": "cycle",
            "involved_account_ids": ["GHOST_A"],
            "time_window": "2026-12-20T10:00Z/10:30Z",
            "supporting_transaction_ids": ["G1"],
            "short_explanation": "Synthetic cycle test.",
            "severity": 0.90,
        }
    ]
    risks = score_accounts([], ev, config=RiskConfig())
    assert len(risks) == 1
    assert risks[0]["account_id"] == "GHOST_A"
    assert risks[0]["risk_score"] >= 40.0


def test_member1_circular_transaction_alias_and_member4_ui_fields():
    from risk_engine.cli import run_scoring_pipeline

    fixtures = build_minimum_matrix_fixtures()
    cyc = fixtures["cycle"]
    m1_style_ev = [
        {
            "pattern_type": "circular_transaction",
            "severity": "critical",
            "involved_account_ids": ["BANK1:CYC_A", "BANK1:CYC_B", "BANK2:CYC_C"],
            "time_window": {"start": "2026-12-20T09:00:00Z", "end": "2026-12-20T09:36:00Z"},
            "supporting_transaction_ids": ["CY_1", "CY_2", "CY_3"],
            "short_explanation": "Cycle detected: CYC_A -> CYC_B -> CYC_C -> CYC_A.",
        }
    ]
    res = run_scoring_pipeline(
        {
            "transactions": cyc.transactions.to_dict(orient="records"),
            "evidence": m1_style_ev,
            "networks": [{"network_id": "NET_1", "accounts": ["BANK1:CYC_A", "BANK1:CYC_B", "BANK2:CYC_C"]}],
            "use_ml": False,
        }
    )
    assert res["summary"]["alerts_count"] == len(res["alerts"]) >= 1
    assert res["summary"]["networks_found"] == 1
    assert res["summary"]["total_transactions"] == len(cyc.transactions)
    top_alert = res["alerts"][0]
    assert top_alert["pattern_type"] == "cycle"
    assert top_alert["severity"] in {"critical", "high", "medium", "low"}
    assert "BANK1:CYC_A" in top_alert["involved_account_ids"]
    assert top_alert["short_explanation"] == top_alert["explanation"]
    assert len(res["account_risks"]) == 3

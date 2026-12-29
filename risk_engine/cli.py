"""JSON stdin/stdout CLI runner for Member 1 Node.js/Express backend integration."""

from __future__ import annotations

import json
import sys
from typing import Any

from intelligence.ml_engine.anomaly_model import (
    IsolationForestAnomalyModel,
    IsolationForestConfig,
)
from intelligence.ml_engine.feature_engineering import extract_account_features
from risk_engine.explainer import build_detection_response_payload
from risk_engine.scorer import score_accounts


def run_scoring_pipeline(payload: dict[str, Any]) -> dict[str, Any]:
    """Execute feature extraction, optional ML scoring, and risk aggregation."""
    transactions = payload.get("transactions") or []
    evidence = payload.get("evidence") or []
    networks = payload.get("networks") or []
    fx_rates = payload.get("fx_rates")
    alert_threshold = float(payload.get("alert_threshold", 40.0))
    use_ml = bool(payload.get("use_ml", True))

    features_df = extract_account_features(transactions, fx_rates=fx_rates)
    ml_model = None
    if use_ml and len(features_df) >= 15:
        ml_model = IsolationForestAnomalyModel(
            IsolationForestConfig(contamination=0.08, random_state=42)
        ).fit(features_df)

    account_risks = score_accounts(features_df, evidence, ml_model=ml_model)
    response = build_detection_response_payload(
        account_risks=account_risks,
        evidence=evidence,
        networks=networks,
        alert_threshold=alert_threshold,
        total_transactions=len(transactions),
    )
    response["account_risks"] = account_risks
    return response


def main() -> int:
    raw = sys.stdin.read()
    payload = json.loads(raw) if raw.strip() else {}
    result = run_scoring_pipeline(payload)
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

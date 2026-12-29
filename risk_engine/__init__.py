"""FraudNet AI Risk Engine package (Member 3)."""

from risk_engine.explainer import (
    attach_ai_summary,
    build_account_explanation,
    build_detection_response_payload,
    format_contributing_factors,
)
from risk_engine.scorer import (
    RiskConfig,
    assign_risk_band,
    score_accounts,
)

__all__ = [
    "RiskConfig",
    "assign_risk_band",
    "score_accounts",
    "attach_ai_summary",
    "build_account_explanation",
    "format_contributing_factors",
    "build_detection_response_payload",
]

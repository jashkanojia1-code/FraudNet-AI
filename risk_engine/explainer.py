"""Human-readable risk explanation and API payload formatters."""

from __future__ import annotations

from typing import Any, Mapping, Sequence

from security.audit import AuditLogger
from security.prompt_guard import enforce_ai_non_override


def format_contributing_factors(
    factors: Sequence[Mapping[str, Any]],
) -> list[dict[str, Any]]:
    """Return sorted, rounded contributing-factor breakdown entries."""
    cleaned: list[dict[str, Any]] = []
    for item in factors:
        cleaned.append(
            {
                "factor": str(item["factor"]),
                "category": str(item.get("category", "signal")),
                "contribution": round(float(item.get("contribution", 0.0)), 2),
                "detail": str(item.get("detail", "")),
            }
        )
    cleaned.sort(key=lambda x: (-abs(x["contribution"]), x["factor"]))
    return cleaned


def build_account_explanation(
    *,
    account_id: str,
    risk_score: float,
    risk_band: str,
    scoring_mode: str,
    matched_evidence: Sequence[Mapping[str, Any]],
    behavioral_highlights: Sequence[str],
    mitigation_notes: Sequence[str],
    anomaly_score: float | None,
) -> str:
    """Build a concise, auditable investigator explanation preserving graph evidence."""
    parts: list[str] = [
        f"Account {account_id} scored {risk_score:.1f}/100 ({risk_band}, mode={scoring_mode})."
    ]

    if matched_evidence:
        pattern_labels = list(
            dict.fromkeys(str(ev["pattern_type"]).replace("_", " ") for ev in matched_evidence)
        )
        tx_count = len(
            {
                tx_id
                for ev in matched_evidence
                for tx_id in ev.get("supporting_transaction_ids", [])
            }
        )
        snippets = [str(ev.get("short_explanation", "")).strip() for ev in matched_evidence[:2]]
        snippets = [s for s in snippets if s]
        parts.append(
            f"Graph evidence ({len(matched_evidence)} item(s), {tx_count} supporting tx): "
            f"{', '.join(pattern_labels)}."
        )
        if snippets:
            parts.append("Key evidence: " + " | ".join(snippets))
    else:
        parts.append("No structural graph fraud pattern evidence matched this account.")

    if behavioral_highlights:
        parts.append("Temporal/flow signals: " + "; ".join(behavioral_highlights) + ".")

    if anomaly_score is not None:
        parts.append(
            f"Unsupervised Isolation Forest anomaly index: {anomaly_score:.1f}/100 "
            "(structural outlier index, not a calibrated fraud probability)."
        )

    if mitigation_notes:
        parts.append("Mitigation: " + "; ".join(mitigation_notes) + ".")

    return " ".join(parts)


def attach_ai_summary(
    account_risk: Mapping[str, Any],
    ai_response: Mapping[str, Any] | None,
    *,
    strict: bool = False,
    audit_logger: AuditLogger | None = None,
    actor: str = "ai_summarizer",
) -> dict[str, Any]:
    """Safely attach an optional read-only AI summary without allowing score/band override."""
    return enforce_ai_non_override(
        account_risk,
        ai_response,
        strict=strict,
        audit_logger=audit_logger,
        actor=actor,
    )


def _band_to_ui_severity(risk_score: float, risk_band: str) -> str:
    """Map Member 3 risk score/band to Member 1/4 UI severity labels."""
    if risk_score >= 80.0:
        return "critical"
    if risk_band == "HIGH" or risk_score >= 70.0:
        return "high"
    if risk_band == "MEDIUM" or risk_score >= 40.0:
        return "medium"
    return "low"


def build_detection_response_payload(
    account_risks: Sequence[Mapping[str, Any]],
    evidence: Sequence[Mapping[str, Any]],
    *,
    networks: Sequence[Mapping[str, Any]] | None = None,
    alert_threshold: float = 40.0,
    dataset_status: str = "analyzed",
    total_transactions: int | None = None,
    audit_logger: AuditLogger | None = None,
    actor: str = "detection_pipeline",
) -> dict[str, Any]:
    """Format Member 3 outputs into the POST /api/v1/detection/run contract shape.

    Returns ``{ "networks": [...], "alerts": [...], "summary": {...} }`` with
    both Member 3 account-risk fields and Member 1/4 UI compatibility aliases.
    """
    alerts = []
    for row in account_risks:
        if float(row["risk_score"]) < alert_threshold:
            continue
        p_types = list(row.get("pattern_types", []))
        primary_pattern = p_types[0] if p_types else "behavioral_risk"
        involved_ordered: list[str] = list(
            dict.fromkeys(
                [str(row["account_id"])]
                + [
                    str(acc)
                    for ev in row.get("matched_evidence", [])
                    for acc in ev.get("involved_account_ids", [])
                ]
            )
        )
        alerts.append(
            {
                "account_id": row["account_id"],
                "risk_score": row["risk_score"],
                "risk_band": row["risk_band"],
                "deterministic_score": row["deterministic_score"],
                "anomaly_score": row["anomaly_score"],
                "scoring_mode": row["scoring_mode"],
                "is_calibrated_probability": row["is_calibrated_probability"],
                "ai_cannot_override_detection": row.get("ai_cannot_override_detection", True),
                "pattern_types": p_types,
                "pattern_type": primary_pattern,
                "severity": _band_to_ui_severity(float(row["risk_score"]), str(row["risk_band"])),
                "involved_account_ids": involved_ordered,
                "evidence_count": row["evidence_count"],
                "supporting_transaction_ids": row["supporting_transaction_ids"],
                "explanation": row["explanation"],
                "short_explanation": row["explanation"],
                "contributing_factors": row["contributing_factors"],
                "matched_evidence": row["matched_evidence"],
            }
        )

    band_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0}
    for row in account_risks:
        band = str(row.get("risk_band", "LOW"))
        band_counts[band] = band_counts.get(band, 0) + 1

    modes = sorted({str(r.get("scoring_mode", "deterministic_only")) for r in account_risks})
    status_val = "empty_dataset" if not account_risks else dataset_status
    net_count = len(networks) if networks is not None else 0
    tx_total = (
        int(total_transactions)
        if total_transactions is not None
        else len(
            {
                tx_id
                for ev in evidence
                for tx_id in ev.get("supporting_transaction_ids", [])
            }
        )
    )
    summary = {
        "status": status_val,
        "total_transactions": tx_total,
        "total_accounts_scored": len(account_risks),
        "alert_count": len(alerts),
        "alerts_count": len(alerts),
        "alert_threshold": float(alert_threshold),
        "risk_band_counts": band_counts,
        "total_evidence_items": len(evidence),
        "network_count": net_count,
        "networks_found": net_count,
        "scoring_modes_used": modes,
        "max_risk_score": max((float(r["risk_score"]) for r in account_risks), default=0.0),
        "security_posture": {
            "untrusted_descriptions_isolated": True,
            "ai_override_permitted": False,
            "is_calibrated_probability": False,
        },
    }

    if audit_logger is not None:
        audit_logger.record_investigation_action(
            actor=actor,
            target_type="detection_run",
            target_id=status_val,
            action="detection_run",
            note=(
                f"Scored {len(account_risks)} account(s); emitted {len(alerts)} alert(s) "
                f"above threshold {alert_threshold:.1f}."
            ),
            supporting_transaction_ids=[
                tx for a in alerts for tx in a.get("supporting_transaction_ids", [])
            ][:50],
        )

    return {
        "networks": list(networks) if networks is not None else [],
        "alerts": alerts,
        "summary": summary,
    }

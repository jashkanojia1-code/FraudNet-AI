"""Deterministic and hybrid explainable account risk scoring engine.

Implements the kickoff interface contract:
    score_accounts(features, evidence) -> list[account_risk]

Key properties:
1. Bounded & reproducible scores in ``[0.0, 100.0]`` with clear bands:
   - LOW:    [0.0, 40.0)
   - MEDIUM: [40.0, 70.0)
   - HIGH:   [70.0, 100.0]
2. Graph evidence remains first-class and visible inside every returned
   ``account_risk`` item (``matched_evidence``, ``pattern_types``,
   ``supporting_transaction_ids``, ``explanation``).
3. Hard-negative protection: high degree / counterparty count alone NEVER
   generates a MEDIUM or HIGH alert when temporal spread and flow retention
   match a steady merchant or regular disbursement aggregator.
4. Optional ML integration: if a fitted ``IsolationForestAnomalyModel`` is
   supplied, blends a bounded ML weight (default 0.20) while blocking ML-only
   HIGH escalations and steady-merchant ML false alarms. If ML is omitted or
   unfitted, falls back seamlessly to ``deterministic_only``.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import math
from typing import Any, Mapping, Sequence

import pandas as pd

from intelligence.contracts import (
    RISK_BAND_THRESHOLDS,
    assert_no_label_leakage,
    assert_no_untrusted_text_in_features,
    normalize_evidence_list,
)
from intelligence.ml_engine.anomaly_model import IsolationForestAnomalyModel
from risk_engine.explainer import (
    build_account_explanation,
    format_contributing_factors,
)
from security.api_graph_guard import ResourceLimits, validate_detection_request
from security.audit import AuditLogger


DEFAULT_PATTERN_WEIGHTS: dict[str, float] = {
    "cycle": 48.0,
    "layering": 45.0,
    "rapid_forwarding": 40.0,
    "fan_in": 42.0,
    "fan_out": 40.0,
}


@dataclass(frozen=True)
class RiskConfig:
    """Configurable, auditable parameters for account risk scoring."""

    pattern_weights: Mapping[str, float] = field(
        default_factory=lambda: dict(DEFAULT_PATTERN_WEIGHTS)
    )
    default_pattern_weight: float = 32.0
    secondary_pattern_decay: float = 0.55
    corroboration_bonus_per_extra_pattern: float = 7.0
    max_corroboration_bonus: float = 14.0
    max_evidence_score: float = 75.0
    max_behavioral_score: float = 25.0
    ml_weight: float = 0.20
    ml_only_cap: float = 48.0
    steady_merchant_cap: float = 34.0
    degree_dampener_factor: float = 0.40
    medium_threshold: float = RISK_BAND_THRESHOLDS["MEDIUM"][0]
    high_threshold: float = RISK_BAND_THRESHOLDS["HIGH"][0]


def assign_risk_band(score: float, config: RiskConfig | None = None) -> str:
    """Map bounded score in [0, 100] to LOW / MEDIUM / HIGH."""
    cfg = config or RiskConfig()
    if score >= cfg.high_threshold:
        return "HIGH"
    if score >= cfg.medium_threshold:
        return "MEDIUM"
    return "LOW"


def _safe_float(row: Mapping[str, Any], key: str, default: float = 0.0) -> float:
    val = row.get(key, default)
    if val is None:
        return default
    try:
        f = float(val)
    except (TypeError, ValueError):
        return default
    if math.isnan(f) or math.isinf(f):
        return default
    return f


def _safe_int(row: Mapping[str, Any], key: str, default: int = 0) -> int:
    return int(round(_safe_float(row, key, float(default))))


def _is_steady_high_volume_merchant(
    row: Mapping[str, Any],
    pattern_types: set[str],
) -> tuple[bool, str]:
    """Identify legitimate steady high-volume merchant or payroll profiles."""
    if "cycle" in pattern_types or "layering" in pattern_types:
        return False, ""

    unique_total = _safe_int(row, "unique_total_counterparties", 0)
    unique_in = _safe_int(row, "unique_in_counterparties", 0)
    unique_out = _safe_int(row, "unique_out_counterparties", 0)
    total_tx = _safe_int(row, "total_tx_count", 0)
    rapid_min = _safe_float(row, "rapid_pass_through_min_ratio", 0.0)
    rapid_in = _safe_float(row, "rapid_pass_through_inflow_ratio", 0.0)
    in_burst = _safe_float(row, "in_burst_concentration_1h", 0.0)
    out_burst = _safe_float(row, "out_burst_concentration_1h", 0.0)
    max_uniq_in_1h = _safe_int(row, "max_unique_in_1h", 0)
    max_uniq_out_1h = _safe_int(row, "max_unique_out_1h", 0)
    active_span = _safe_float(row, "active_span_hours", 0.0)
    out_amt_cv = _safe_float(row, "out_amount_cv", 1.0)
    out_gap_cv = _safe_float(row, "out_interarrival_cv", 1.0)
    in_gap_cv = _safe_float(row, "in_interarrival_cv", 1.0)

    # Ignore degenerate 1h burst == 1.0 caused solely by 1-2 isolated transactions on one side.
    eff_in_burst = in_burst if max_uniq_in_1h >= 3 else 0.0
    eff_out_burst = out_burst if max_uniq_out_1h >= 3 else 0.0
    eff_max_burst = max(eff_in_burst, eff_out_burst)

    # Profile 1: Steady merchant/marketplace receiving from many counterparties over time
    # without rapid pass-through behavior.
    high_degree = unique_total >= 8 or total_tx >= 12
    low_pass_through = rapid_min < 0.25 and rapid_in < 0.30
    steady_timing = (
        eff_max_burst <= 0.35
        or (active_span >= 10.0 and eff_max_burst <= 0.50)
        or (in_gap_cv <= 0.35 and active_span >= 4.0 and eff_max_burst <= 0.55)
    )
    if high_degree and low_pass_through and steady_timing:
        return (
            True,
            f"Steady high-volume profile ({unique_total} counterparties over {active_span:.1f}h, "
            f"rapid pass-through={rapid_min:.2f}, effective 1h burst={eff_max_burst:.2f}); "
            "degree alone attenuated.",
        )

    # Profile 2: Regular payroll / corporate disbursement aggregator (1 funding source -> many payouts)
    # Must show either near-identical fixed salaries (CV <= 0.025) or multi-hour scheduled cadence,
    # never a rapid (<1h) variable-amount dispersion burst.
    is_uniform_salary = out_amt_cv <= 0.025 and out_gap_cv <= 0.35
    is_scheduled_batch = active_span >= 2.0 and out_amt_cv <= 0.15 and out_gap_cv <= 0.35
    if (
        unique_in <= 1
        and unique_out >= 5
        and "fan_in" not in pattern_types
        and (is_uniform_salary or is_scheduled_batch)
    ):
        return (
            True,
            f"Regular disbursement/payroll profile (1 funding source -> {unique_out} recipients over "
            f"{active_span:.1f}h, amount CV={out_amt_cv:.2f}, interval CV={out_gap_cv:.2f}); "
            "degree alone attenuated.",
        )

    return False, ""


def _score_single_account(
    row: Mapping[str, Any],
    matched_evidence: list[dict[str, Any]],
    *,
    anomaly_row: Mapping[str, Any] | None,
    cfg: RiskConfig,
    feature_row_missing: bool = False,
) -> dict[str, Any]:
    """Compute bounded, explainable deterministic and hybrid risk score for one account."""
    account_id = str(row["account_id"])
    factors: list[dict[str, Any]] = []
    mitigation_notes: list[str] = []
    behavioral_highlights: list[str] = []

    pattern_groups: dict[str, list[dict[str, Any]]] = {}
    for ev in matched_evidence:
        p_type = str(ev["pattern_type"])
        pattern_groups.setdefault(p_type, []).append(ev)

    pattern_types = list(pattern_groups.keys())
    pattern_set = set(pattern_types)

    is_steady_benign, benign_note = _is_steady_high_volume_merchant(row, pattern_set)
    if is_steady_benign and benign_note:
        mitigation_notes.append(benign_note)

    # 1. Graph Pattern Evidence Score (0..75)
    pattern_contribs: list[tuple[str, float, float, int]] = []
    for p_type, items in pattern_groups.items():
        base_w = float(cfg.pattern_weights.get(p_type, cfg.default_pattern_weight))
        max_sev = max(float(it["severity"]) for it in items)
        recurrence_boost = min(0.12, 0.04 * (len(items) - 1))
        eff_sev = min(1.0, max_sev + recurrence_boost)

        raw_pts = base_w * eff_sev
        if is_steady_benign and p_type in {"fan_in", "fan_out"}:
            attenuated_pts = raw_pts * cfg.degree_dampener_factor
            damp_delta = attenuated_pts - raw_pts
            factors.append(
                {
                    "factor": f"mitigation_steady_{p_type}",
                    "category": "mitigation",
                    "contribution": damp_delta,
                    "detail": (
                        f"Attenuated {p_type} degree signal by {1.0 - cfg.degree_dampener_factor:.0%} "
                        "due to steady temporal activity and low pass-through."
                    ),
                }
            )
            pts = attenuated_pts
        else:
            pts = raw_pts

        pattern_contribs.append((p_type, pts, eff_sev, len(items)))

    pattern_contribs.sort(key=lambda item: (-item[1], item[0]))

    evidence_score = 0.0
    for idx, (p_type, pts, eff_sev, cnt) in enumerate(pattern_contribs):
        weight_mult = 1.0 if idx == 0 else cfg.secondary_pattern_decay
        weighted_pts = pts * weight_mult
        evidence_score += weighted_pts
        factors.append(
            {
                "factor": f"graph_pattern_{p_type}",
                "category": "graph_evidence",
                "contribution": weighted_pts,
                "detail": (
                    f"{cnt} {p_type.replace('_', ' ')} evidence item(s), "
                    f"effective severity={eff_sev:.2f}."
                ),
            }
        )

    if len(pattern_contribs) > 1 and not (is_steady_benign and pattern_set <= {"fan_in", "fan_out"}):
        corr_bonus = min(
            cfg.max_corroboration_bonus,
            cfg.corroboration_bonus_per_extra_pattern * (len(pattern_contribs) - 1),
        )
        evidence_score += corr_bonus
        factors.append(
            {
                "factor": "multi_pattern_corroboration",
                "category": "graph_evidence",
                "contribution": corr_bonus,
                "detail": f"Overlapping signals across {len(pattern_contribs)} distinct pattern types.",
            }
        )

    evidence_score = min(cfg.max_evidence_score, evidence_score)

    # 2. Temporal & Pass-Through Behavioral Score (0..25; ZERO raw-degree points!)
    rapid_min = _safe_float(row, "rapid_pass_through_min_ratio", 0.0)
    rapid_in = _safe_float(row, "rapid_pass_through_inflow_ratio", 0.0)
    rapid_out = _safe_float(row, "rapid_pass_through_outflow_ratio", 0.0)
    rapid_speed = _safe_float(row, "rapid_forwarding_speed", 0.0)
    symmetry = _safe_float(row, "out_in_amount_symmetry", 0.0)
    net_ret = _safe_float(row, "net_retention_ratio", 1.0)
    in_burst = _safe_float(row, "in_burst_concentration_1h", 0.0)
    out_burst = _safe_float(row, "out_burst_concentration_1h", 0.0)
    max_uniq_in_1h = _safe_int(row, "max_unique_in_1h", 0)
    max_uniq_out_1h = _safe_int(row, "max_unique_out_1h", 0)
    bidir_ratio = _safe_float(row, "bidirectional_counterparty_ratio", 0.0)
    in_tx = _safe_int(row, "in_tx_count", 0)
    out_tx = _safe_int(row, "out_tx_count", 0)

    behavioral_score = 0.0
    if not feature_row_missing:
        rapid_pts = 12.0 * (0.65 * rapid_min + 0.35 * rapid_speed * rapid_out)
        if rapid_pts >= 0.5:
            behavioral_score += rapid_pts
            behavioral_highlights.append(
                f"rapid pass-through ratio={rapid_min:.2f}, forwarding speed={rapid_speed:.2f}"
            )
            factors.append(
                {
                    "factor": "behavioral_rapid_pass_through",
                    "category": "temporal_flow",
                    "contribution": rapid_pts,
                    "detail": (
                        f"Matched inflow->outflow rapid ratio={rapid_min:.2f} "
                        f"(in={rapid_in:.2f}, out={rapid_out:.2f}), speed={rapid_speed:.2f}."
                    ),
                }
            )

        if in_tx > 0 and out_tx > 0 and rapid_min >= 0.30:
            sym_pts = 5.0 * symmetry * (1.0 - net_ret)
            if sym_pts >= 0.3:
                behavioral_score += sym_pts
                behavioral_highlights.append(
                    f"low net retention={net_ret:.2f}, flow symmetry={symmetry:.2f}"
                )
                factors.append(
                    {
                        "factor": "behavioral_low_net_retention",
                        "category": "temporal_flow",
                        "contribution": sym_pts,
                        "detail": (
                            f"Low net retention ({net_ret:.2f}) with inflow/outflow symmetry ({symmetry:.2f})."
                        ),
                    }
                )

        burst_signal = 0.0
        if max_uniq_in_1h >= 4 and in_burst > burst_signal:
            burst_signal = in_burst
        if max_uniq_out_1h >= 4 and out_burst > burst_signal:
            burst_signal = out_burst
        if burst_signal > 0.0 and not is_steady_benign:
            burst_pts = 5.0 * burst_signal
            behavioral_score += burst_pts
            behavioral_highlights.append(
                f"1h burst concentration={burst_signal:.2f} "
                f"(max 1h unique in={max_uniq_in_1h}, out={max_uniq_out_1h})"
            )
            factors.append(
                {
                    "factor": "behavioral_short_window_burst",
                    "category": "temporal_flow",
                    "contribution": burst_pts,
                    "detail": (
                        f"Concentrated 1-hour activity (burst={burst_signal:.2f}, "
                        f"max unique 1h in={max_uniq_in_1h}, out={max_uniq_out_1h})."
                    ),
                }
            )

        if bidir_ratio > 0.25 and (in_tx + out_tx) >= 3:
            bidir_pts = 3.0 * bidir_ratio
            behavioral_score += bidir_pts
            behavioral_highlights.append(f"bidirectional counterparties={bidir_ratio:.2f}")
            factors.append(
                {
                    "factor": "behavioral_bidirectional_counterparties",
                    "category": "temporal_flow",
                    "contribution": bidir_pts,
                    "detail": f"Bidirectional counterparty overlap ratio={bidir_ratio:.2f}.",
                }
            )

    behavioral_score = min(cfg.max_behavioral_score, behavioral_score)

    if is_steady_benign and behavioral_score > 0.0:
        damp_behav = behavioral_score * 0.5
        behavioral_score -= damp_behav
        factors.append(
            {
                "factor": "mitigation_steady_behavior_dampener",
                "category": "mitigation",
                "contribution": -damp_behav,
                "detail": "Reduced behavioral score due to steady high-volume merchant/payroll profile.",
            }
        )

    deterministic_score = float(min(100.0, max(0.0, evidence_score + behavioral_score)))

    # 3. Optional Hybrid ML Anomaly Blending
    anomaly_score: float | None = None
    raw_anomaly_score: float | None = None
    scoring_mode = "deterministic_only"
    final_score = deterministic_score

    if anomaly_row is not None:
        raw_anom_idx = anomaly_row.get("anomaly_score")
        raw_df_val = anomaly_row.get("raw_decision_function")
        if raw_anom_idx is not None and not math.isnan(float(raw_anom_idx)):
            anomaly_score = float(min(100.0, max(0.0, float(raw_anom_idx))))
            if raw_df_val is not None and not math.isnan(float(raw_df_val)):
                raw_anomaly_score = float(raw_df_val)
            scoring_mode = "hybrid"

            w_ml = float(min(0.25, max(0.0, cfg.ml_weight)))
            blended = (1.0 - w_ml) * deterministic_score + w_ml * anomaly_score

            # Preserve deterministic detection: ML may elevate or refine confirmed pattern
            # triage, but cannot suppress a valid deterministic alert below MEDIUM.
            if deterministic_score >= cfg.medium_threshold and not is_steady_benign:
                blended = max(blended, cfg.medium_threshold)

            # Safety guard 1: steady merchants cannot be escalated into alerts by ML outlier volume.
            if is_steady_benign and len(pattern_contribs) == 0:
                if blended > cfg.steady_merchant_cap:
                    mitigation_notes.append(
                        f"ML anomaly index ({anomaly_score:.1f}) capped below alert threshold "
                        "because steady merchant/disbursement behavior showed no structural fraud pattern."
                    )
                    blended = min(blended, cfg.steady_merchant_cap)
            elif is_steady_benign and pattern_set <= {"fan_in", "fan_out"}:
                blended = min(blended, cfg.steady_merchant_cap)

            # Safety guard 2: unsupervised ML alone without graph evidence cannot raise a HIGH alert.
            if len(matched_evidence) == 0 and deterministic_score < 20.0 and blended > cfg.ml_only_cap:
                mitigation_notes.append(
                    f"Capped unsupervised-only score at {cfg.ml_only_cap:.1f} because no graph fraud pattern corroborated the anomaly."
                )
                blended = cfg.ml_only_cap

            ml_delta = blended - deterministic_score
            factors.append(
                {
                    "factor": "ml_isolation_forest_anomaly",
                    "category": "ml_anomaly",
                    "contribution": ml_delta,
                    "detail": (
                        f"Isolation Forest anomaly index={anomaly_score:.1f}/100 "
                        f"(raw decision_function={raw_anomaly_score}); blended with weight={w_ml:.2f}."
                    ),
                }
            )
            final_score = float(min(100.0, max(0.0, blended)))

    final_score = round(final_score, 2)
    deterministic_score_r = round(deterministic_score, 2)
    anomaly_score_r = round(anomaly_score, 2) if anomaly_score is not None else None
    raw_anomaly_r = round(raw_anomaly_score, 6) if raw_anomaly_score is not None else None
    risk_band = assign_risk_band(final_score, cfg)

    supporting_txs = list(
        dict.fromkeys(
            tx_id
            for ev in matched_evidence
            for tx_id in ev.get("supporting_transaction_ids", [])
        )
    )

    explanation = build_account_explanation(
        account_id=account_id,
        risk_score=final_score,
        risk_band=risk_band,
        scoring_mode=scoring_mode,
        matched_evidence=matched_evidence,
        behavioral_highlights=behavioral_highlights,
        mitigation_notes=mitigation_notes,
        anomaly_score=anomaly_score_r,
    )

    currency_context = {
        "primary_currency": str(row.get("primary_currency", "UNKNOWN")),
        "distinct_currency_count": _safe_int(row, "distinct_currency_count", 0),
        "unconverted_multi_currency": bool(row.get("unconverted_multi_currency", False)),
    }

    return {
        "account_id": account_id,
        "risk_score": final_score,
        "risk_band": risk_band,
        "deterministic_score": deterministic_score_r,
        "anomaly_score": anomaly_score_r,
        "raw_anomaly_score": raw_anomaly_r,
        "scoring_mode": scoring_mode,
        "is_calibrated_probability": False,
        "ai_cannot_override_detection": True,
        "evidence_count": len(matched_evidence),
        "pattern_types": pattern_types,
        "supporting_transaction_ids": supporting_txs,
        "matched_evidence": matched_evidence,
        "contributing_factors": format_contributing_factors(factors),
        "explanation": explanation,
        "mitigation_notes": mitigation_notes,
        "currency_context": currency_context,
    }


def score_accounts(
    features: pd.DataFrame | Sequence[Mapping[str, Any]] | None,
    evidence: Sequence[Mapping[str, Any]] | None,
    *,
    ml_model: IsolationForestAnomalyModel | None = None,
    config: RiskConfig | None = None,
    limits: ResourceLimits | None = None,
    audit_logger: AuditLogger | None = None,
) -> list[dict[str, Any]]:
    """Score accounts using deterministic graph/temporal rules and optional ML anomaly index.

    Conforms to the required kickoff interface:
        score_accounts(features, evidence) -> list[account_risk]
    """
    cfg = config or RiskConfig()
    raw_ev_list = list(evidence) if evidence else []

    if features is None:
        feat_df = pd.DataFrame()
    elif isinstance(features, pd.DataFrame):
        feat_df = features.copy()
    else:
        feat_df = pd.DataFrame(list(features))

    validate_detection_request(
        account_count=len(feat_df),
        evidence_count=len(raw_ev_list),
        alert_threshold=cfg.medium_threshold,
        limits=limits,
        audit_logger=audit_logger,
    )

    norm_evidence = normalize_evidence_list(raw_ev_list)

    if not feat_df.empty:
        assert_no_label_leakage(feat_df, context="score_accounts")
        assert_no_untrusted_text_in_features(feat_df, context="score_accounts")
        if "account_id" not in feat_df.columns:
            raise KeyError("features must include 'account_id'.")
        feat_df["account_id"] = feat_df["account_id"].astype(str).str.strip()

    # Index evidence per involved account preserving exact order.
    evidence_by_account: dict[str, list[dict[str, Any]]] = {}
    for ev in norm_evidence:
        for acc_id in ev["involved_account_ids"]:
            evidence_by_account.setdefault(acc_id, []).append(ev)

    if feat_df.empty and not evidence_by_account:
        return []

    anomaly_map: dict[str, dict[str, Any]] = {}
    if ml_model is not None and ml_model.is_fitted and not feat_df.empty:
        anom_df = ml_model.score_features(feat_df)
        for rec in anom_df.to_dict(orient="records"):
            anomaly_map[str(rec["account_id"])] = rec

    results: list[dict[str, Any]] = []
    seen_accounts: set[str] = set()

    if not feat_df.empty:
        for rec in feat_df.to_dict(orient="records"):
            acc_id = str(rec["account_id"])
            seen_accounts.add(acc_id)
            results.append(
                _score_single_account(
                    rec,
                    evidence_by_account.get(acc_id, []),
                    anomaly_row=anomaly_map.get(acc_id),
                    cfg=cfg,
                    feature_row_missing=False,
                )
            )

    # Gracefully score any evidence-only account omitted from feature table.
    for acc_id in sorted(set(evidence_by_account.keys()) - seen_accounts):
        stub_row = {"account_id": acc_id}
        results.append(
            _score_single_account(
                stub_row,
                evidence_by_account[acc_id],
                anomaly_row=None,
                cfg=cfg,
                feature_row_missing=True,
            )
        )

    results.sort(key=lambda r: (-float(r["risk_score"]), str(r["account_id"])))
    return results

"""Unified M2 (Graph Engine) -> M3 (ML/Risk Engine) -> M4-compatible JSON pipeline.

Reads ``{"transactions": [...]}`` from stdin and prints the combined detection
response to stdout for the Node.js/Express backend.
"""

from __future__ import annotations

import json
import sys
from typing import Any

import networkx as nx
import pandas as pd

from intelligence.graph_engine import build_graph, detect_patterns
from risk_engine.cli import run_scoring_pipeline

# Map canonical graph/risk names to the labels consumed by the React UI.
UI_PATTERN_NAMES = {
    "cycle": "circular_transaction",
    "rapid_forwarding": "rapid_movement",
}


def _strip_labels(transactions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{k: v for k, v in tx.items() if k != "label"} for tx in transactions]


def _normalize_time_window(tw: Any) -> dict[str, str] | Any:
    if isinstance(tw, (list, tuple)) and len(tw) == 2:
        return {"start": str(tw[0]), "end": str(tw[1])}
    return tw


def _build_networks(evidence: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Group overlapping pattern evidence into connected account clusters."""
    cluster_graph = nx.Graph()
    for item in evidence:
        accounts = item.get("involved_account_ids") or []
        for acct in accounts:
            cluster_graph.add_node(acct)
        if len(accounts) >= 2:
            anchor = accounts[0]
            for other in accounts[1:]:
                cluster_graph.add_edge(anchor, other)

    networks: list[dict[str, Any]] = []
    components = sorted(
        (sorted(comp) for comp in nx.connected_components(cluster_graph)),
        key=lambda c: (-len(c), c[0]),
    )
    for idx, accounts in enumerate(components, start=1):
        acct_set = set(accounts)
        alert_count = sum(
            1
            for item in evidence
            if acct_set.intersection(item.get("involved_account_ids") or [])
        )
        networks.append(
            {
                "network_id": f"NET_{idx}",
                "accounts": accounts,
                "alert_count": alert_count,
            }
        )
    return networks


def _to_ui_alerts(evidence: list[dict[str, Any]]) -> list[dict[str, Any]]:
    alerts: list[dict[str, Any]] = []
    for item in evidence:
        raw_pattern = str(item.get("pattern_type", "unknown"))
        alerts.append(
            {
                "pattern_type": UI_PATTERN_NAMES.get(raw_pattern, raw_pattern),
                "severity": str(item.get("severity", "medium")).lower(),
                "involved_account_ids": list(item.get("involved_account_ids") or []),
                "time_window": item.get("time_window"),
                "supporting_transaction_ids": list(
                    item.get("supporting_transaction_ids") or []
                ),
                "short_explanation": str(item.get("short_explanation", "")).strip(),
            }
        )
    return alerts


def run_pipeline(transactions: list[dict[str, Any]], use_ml: bool = True) -> dict[str, Any]:
    clean_txs = _strip_labels(transactions or [])
    if not clean_txs:
        return {
            "summary": {
                "total_transactions": 0,
                "networks_found": 0,
                "alerts_count": 0,
                "total_accounts_scored": 0,
                "risk_band_counts": {"LOW": 0, "MEDIUM": 0, "HIGH": 0},
                "scoring_modes_used": [],
                "status": "empty_dataset",
                "engine_connected": True,
            },
            "networks": [],
            "alerts": [],
            "account_risks": [],
        }

    tx_df = pd.DataFrame(clean_txs)
    graph = build_graph(tx_df)
    raw_evidence = detect_patterns(graph, tx_df)

    evidence: list[dict[str, Any]] = []
    for item in raw_evidence:
        d = item.to_dict() if hasattr(item, "to_dict") else dict(item)
        d["time_window"] = _normalize_time_window(d.get("time_window"))
        evidence.append(d)

    networks = _build_networks(evidence)
    m3_result = run_scoring_pipeline(
        {
            "transactions": clean_txs,
            "evidence": evidence,
            "networks": networks,
            "use_ml": use_ml,
        }
    )

    ui_alerts = _to_ui_alerts(evidence)
    m3_summary = m3_result.get("summary") or {}
    return {
        "summary": {
            "total_transactions": len(clean_txs),
            "networks_found": len(networks),
            "alerts_count": len(ui_alerts),
            "total_accounts_scored": m3_summary.get("total_accounts_scored", 0),
            "risk_band_counts": m3_summary.get("risk_band_counts", {}),
            "scoring_modes_used": m3_summary.get("scoring_modes_used", []),
            "max_risk_score": m3_summary.get("max_risk_score", 0.0),
            "security_posture": m3_summary.get("security_posture", {}),
            "engine_connected": True,
        },
        "networks": networks,
        "alerts": ui_alerts,
        "account_risks": m3_result.get("account_risks", []),
    }


def main() -> int:
    raw = sys.stdin.read()
    payload = json.loads(raw) if raw.strip() else {}
    result = run_pipeline(
        payload.get("transactions") or [],
        use_ml=bool(payload.get("use_ml", True)),
    )
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""
Deterministic pattern detectors.

Every detector returns PatternEvidence, never a bare True/False. Searches are
bounded by hop count and time window, so nothing enumerates unbounded paths.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

import networkx as nx
import pandas as pd

from .graph_features import prepare_transactions


@dataclass
class PatternEvidence:
    pattern_type: str
    involved_account_ids: list[str]
    time_window: tuple[str, str]
    supporting_transaction_ids: list[str]
    short_explanation: str
    severity: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


DEFAULT_CONFIG: dict[str, Any] = {
    "fan_window": "1h",
    "fan_min_distinct": 5,
    "cycle_min_len": 3,
    "cycle_max_len": 4,
    "cycle_window": "72h",
    "layer_min_hops": 3,
    "layer_max_hops": 4,
    "layer_window": "48h",
    "layer_ratio": (0.8, 1.05),
    "rapid_hold": "30m",
    "rapid_min_share": 0.8,
    "max_evidence": 500,
}


def is_chronological(timestamps) -> bool:
    ts = list(timestamps)
    return all(a <= b for a, b in zip(ts, ts[1:]))


# ---------------------------------------------------------------------------
# Fan-in / fan-out
# ---------------------------------------------------------------------------

def _best_burst(events: pd.DataFrame, party_col: str, span: pd.Timedelta, min_distinct: int):
    """
    Sliding window over time-sorted events. Returns the window with the most
    distinct counterparties, if it reaches min_distinct; otherwise None.
    """
    ts = events["timestamp"].tolist()
    parties = events[party_col].tolist()
    ids = events["transaction_id"].tolist()
    n = len(ts)

    counts: dict[str, int] = {}
    j = 0
    best = None
    for i in range(n):
        while j < n and ts[j] - ts[i] <= span:
            counts[parties[j]] = counts.get(parties[j], 0) + 1
            j += 1
        distinct = len(counts)
        if distinct >= min_distinct and (best is None or distinct > best[0]):
            best = (distinct, i, j)
        counts[parties[i]] -= 1
        if counts[parties[i]] == 0:
            del counts[parties[i]]

    if best is None:
        return None
    distinct, i, j = best
    return {
        "distinct": distinct,
        "parties": sorted(set(parties[i:j])),
        "txids": ids[i:j],
        "start": ts[i],
        "end": ts[j - 1],
    }


def _burst_evidence(pattern: str, account: str, burst: dict, window: str, min_distinct: int) -> PatternEvidence:
    distinct = burst["distinct"]
    if pattern == "fan_in":
        text = f"{distinct} distinct accounts sent funds to {account} within {window}"
    else:
        text = f"{account} sent funds to {distinct} distinct accounts within {window}"

    return PatternEvidence(
        pattern_type=pattern,
        involved_account_ids=[account, *burst["parties"]],
        time_window=(burst["start"].isoformat(), burst["end"].isoformat()),
        supporting_transaction_ids=burst["txids"],
        short_explanation=text,
        severity="high" if distinct >= 2 * min_distinct else "medium",
    )


def detect_fan_in(transactions, window="1h", min_distinct=5, max_results=500):
    tx = prepare_transactions(transactions)
    span = pd.Timedelta(window)
    results: list[PatternEvidence] = []
    for account, grp in tx.groupby("destination_account", sort=True):
        burst = _best_burst(grp, "source_account", span, min_distinct)
        if burst is not None:
            results.append(_burst_evidence("fan_in", account, burst, window, min_distinct))
            if len(results) >= max_results:
                break
    return results


def detect_fan_out(transactions, window="1h", min_distinct=5, max_results=500):
    tx = prepare_transactions(transactions)
    span = pd.Timedelta(window)
    results: list[PatternEvidence] = []
    for account, grp in tx.groupby("source_account", sort=True):
        burst = _best_burst(grp, "destination_account", span, min_distinct)
        if burst is not None:
            results.append(_burst_evidence("fan_out", account, burst, window, min_distinct))
            if len(results) >= max_results:
                break
    return results


# ---------------------------------------------------------------------------
# Graph adjacency helper (used by cycles and layering)
# ---------------------------------------------------------------------------

def _adjacency(g: nx.MultiDiGraph) -> dict[str, list[dict]]:
    """Outgoing edges per node, sorted chronologically."""
    adj: dict[str, list[dict]] = {}
    for node in g.nodes:
        edges = [
            {
                "dst": v,
                "txid": d["transaction_id"],
                "amount": float(d["amount"]),
                "ts": d["timestamp"],
            }
            for _, v, d in g.out_edges(node, data=True)
        ]
        edges.sort(key=lambda e: (e["ts"], e["txid"]))
        adj[node] = edges
    return adj


# ---------------------------------------------------------------------------
# Circular transactions
# ---------------------------------------------------------------------------

def _cycles_from(start, adj, min_len, max_len, span):
    """
    Chronological cycles beginning and ending at `start`.
    Only accepts nodes greater than `start`, so each cycle is reported once,
    from its smallest account.
    """
    found: list[list[dict]] = []

    def dfs(node, path, nodes):
        last_ts = path[-1]["ts"] if path else None
        first_ts = path[0]["ts"] if path else None
        for e in adj.get(node, []):
            if last_ts is not None and e["ts"] < last_ts:
                continue  # must move forward in time
            if first_ts is not None and e["ts"] - first_ts > span:
                break  # sorted by time, so all later edges are also too late
            if e["dst"] == start:
                if len(path) + 1 >= min_len:
                    found.append(path + [e])
                continue
            if e["dst"] < start or e["dst"] in nodes or len(path) + 1 >= max_len:
                continue
            dfs(e["dst"], path + [e], nodes + [e["dst"]])

    dfs(start, [], [start])
    return found


def _cycle_evidence(start, path) -> PatternEvidence:
    timestamps = [e["ts"] for e in path]
    nodes = [start] + [e["dst"] for e in path[:-1]]
    route = " -> ".join(nodes + [start])
    return PatternEvidence(
        pattern_type="cycle",
        involved_account_ids=nodes,
        time_window=(timestamps[0].isoformat(), timestamps[-1].isoformat()),
        supporting_transaction_ids=[e["txid"] for e in path],
        short_explanation=(
            f"Funds returned to {start} after {len(path)} chronological transfers ({route})"
        ),
        severity="high",
    )


def detect_cycles(graph, min_len=3, max_len=4, window="72h", max_results=500):
    adj = _adjacency(graph)
    span = pd.Timedelta(window)
    results: list[PatternEvidence] = []
    for start in sorted(adj):
        for path in _cycles_from(start, adj, min_len, max_len, span):
            timestamps = [e["ts"] for e in path]
            if not is_chronological(timestamps):
                continue  # safety check; the DFS already enforces this
            results.append(_cycle_evidence(start, path))
            if len(results) >= max_results:
                return results
    return results


# ---------------------------------------------------------------------------
# Layering
# ---------------------------------------------------------------------------

def _layer_evidence(path, nodes, ratios) -> PatternEvidence:
    intermediaries = len(nodes) - 2
    return PatternEvidence(
        pattern_type="layering",
        involved_account_ids=nodes,
        time_window=(path[0]["ts"].isoformat(), path[-1]["ts"].isoformat()),
        supporting_transaction_ids=[e["txid"] for e in path],
        short_explanation=(
            f"Funds moved through {intermediaries} intermediary account(s) in "
            f"{len(path)} hops; each hop forwarded {min(ratios):.0%} to "
            f"{max(ratios):.0%} of the incoming amount"
        ),
        severity="high" if len(path) >= 4 else "medium",
    )


def detect_layering(graph, min_hops=3, max_hops=4, window="48h", ratio=(0.8, 1.05), max_results=500):
    """
    Chronological chains of at least `min_hops` transfers where each
    intermediate account forwards a similar amount to what it received.
    Only maximal chains are reported (chains that could still be extended
    are skipped in favour of their longer version). min_hops must be >= 2.
    """
    adj = _adjacency(graph)
    span = pd.Timedelta(window)
    lo, hi = ratio
    results: list[PatternEvidence] = []

    def dfs(path, nodes):
        if len(results) >= max_results:
            return
        last = path[-1]
        extended = False
        if len(path) < max_hops and last["amount"] > 0:
            for e in adj.get(last["dst"], []):
                if e["ts"] < last["ts"]:
                    continue
                if e["ts"] - path[0]["ts"] > span:
                    break
                if e["dst"] in nodes:
                    continue
                retained = e["amount"] / last["amount"]
                if not (lo <= retained <= hi):
                    continue
                extended = True
                dfs(path + [e], nodes + [e["dst"]])
        if not extended and len(path) >= min_hops:
            ratios = [
                nxt["amount"] / cur["amount"]
                for cur, nxt in zip(path, path[1:])
            ]
            results.append(_layer_evidence(path, nodes, ratios))

    for start in sorted(adj):
        for e in adj[start]:
            if e["dst"] == start:
                continue
            dfs([e], [start, e["dst"]])
            if len(results) >= max_results:
                return results
    return results


# ---------------------------------------------------------------------------
# Rapid forwarding (optional fourth pattern)
# ---------------------------------------------------------------------------

def detect_rapid_forwarding(transactions, hold="30m", min_share=0.8, max_results=500):
    """
    An account receives funds and sends at least `min_share` of the amount
    onward within `hold`. One alert per account.
    """
    tx = prepare_transactions(transactions)
    span = pd.Timedelta(hold)
    outbound = {acct: grp for acct, grp in tx.groupby("source_account", sort=False)}
    results: list[PatternEvidence] = []

    for account, inbound in tx.groupby("destination_account", sort=False):
        outs = outbound.get(account)
        if outs is None:
            continue
        for inc in inbound.itertuples(index=False):
            if inc.amount <= 0:
                continue
            fwd = outs[
                (outs["timestamp"] >= inc.timestamp)
                & (outs["timestamp"] <= inc.timestamp + span)
            ]
            if fwd.empty:
                continue
            total = float(fwd["amount"].sum())
            if total >= min_share * inc.amount:
                delay_min = (fwd["timestamp"].min() - inc.timestamp).total_seconds() / 60
                results.append(PatternEvidence(
                    pattern_type="rapid_forwarding",
                    involved_account_ids=[
                        inc.source_account,
                        account,
                        *sorted(set(fwd["destination_account"])),
                    ],
                    time_window=(
                        inc.timestamp.isoformat(),
                        fwd["timestamp"].max().isoformat(),
                    ),
                    supporting_transaction_ids=[inc.transaction_id, *fwd["transaction_id"].tolist()],
                    short_explanation=(
                        f"{account} forwarded {total / inc.amount:.0%} of an incoming "
                        f"transfer within {hold} (first outflow after {delay_min:.0f} min)"
                    ),
                    severity="medium",
                ))
                break  # one alert per account
        if len(results) >= max_results:
            break
    return results


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def detect_patterns(graph: nx.MultiDiGraph, transactions: pd.DataFrame, config: dict | None = None):
    cfg = {**DEFAULT_CONFIG, **(config or {})}
    cap = cfg["max_evidence"]

    evidence: list[PatternEvidence] = []
    evidence += detect_fan_in(transactions, cfg["fan_window"], cfg["fan_min_distinct"], cap)
    evidence += detect_fan_out(transactions, cfg["fan_window"], cfg["fan_min_distinct"], cap)
    evidence += detect_cycles(graph, cfg["cycle_min_len"], cfg["cycle_max_len"], cfg["cycle_window"], cap)
    evidence += detect_layering(
        graph,
        cfg["layer_min_hops"],
        cfg["layer_max_hops"],
        cfg["layer_window"],
        tuple(cfg["layer_ratio"]),
        cap,
    )
    evidence += detect_rapid_forwarding(transactions, cfg["rapid_hold"], cfg["rapid_min_share"], cap)
    return evidence
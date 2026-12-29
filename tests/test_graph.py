import pandas as pd
import pytest

from intelligence.graph_engine.graph_builder import build_graph
from intelligence.graph_engine.graph_features import account_features
from intelligence.graph_engine.pattern_detection import (
    detect_cycles,
    detect_fan_in,
    detect_fan_out,
    detect_layering,
    detect_patterns,
    detect_rapid_forwarding,
    is_chronological,
)

COLUMNS = [
    "transaction_id",
    "source_account",
    "destination_account",
    "amount",
    "currency",
    "timestamp",
]
T0 = pd.Timestamp("2026-12-29 10:00", tz="UTC")


def make_tx(rows):
    """rows: (transaction_id, source, destination, amount, minutes_after_T0)"""
    records = [
        {
            "transaction_id": t,
            "source_account": s,
            "destination_account": d,
            "amount": a,
            "currency": "INR",
            "timestamp": T0 + pd.Timedelta(minutes=m),
        }
        for t, s, d, a, m in rows
    ]
    return pd.DataFrame(records, columns=COLUMNS)


# ---- graph builder and features -------------------------------------------

def test_build_graph_keeps_parallel_transfers():
    tx = make_tx([("t1", "A", "B", 100, 0), ("t2", "A", "B", 50, 5)])
    g = build_graph(tx)
    assert g.number_of_edges() == 2
    assert {d["transaction_id"] for _, _, d in g.edges(data=True)} == {"t1", "t2"}


def test_build_graph_rejects_missing_column():
    tx = make_tx([("t1", "A", "B", 100, 0)]).drop(columns=["amount"])
    with pytest.raises(ValueError):
        build_graph(tx)


def test_account_features_separates_counts_from_counterparties():
    tx = make_tx([
        ("t1", "A", "B", 10, 0),
        ("t2", "A", "B", 10, 1),
        ("t3", "A", "C", 10, 2),
    ])
    f = account_features(tx)
    assert f.loc["A", "out_count"] == 3
    assert f.loc["A", "distinct_out_counterparties"] == 2


# ---- fan-in / fan-out ------------------------------------------------------

def test_fan_in_detected():
    tx = make_tx([(f"t{i}", f"S{i}", "MULE", 100, i) for i in range(6)])
    res = detect_fan_in(tx, window="1h", min_distinct=5)
    assert len(res) == 1
    assert res[0].pattern_type == "fan_in"
    assert "MULE" in res[0].involved_account_ids
    assert len(res[0].supporting_transaction_ids) == 6


def test_fan_in_below_threshold_not_flagged():
    tx = make_tx([(f"t{i}", f"S{i}", "X", 100, i) for i in range(4)])
    assert detect_fan_in(tx, window="1h", min_distinct=5) == []


def test_fan_out_detected():
    tx = make_tx([(f"t{i}", "SRC", f"R{i}", 100, i) for i in range(6)])
    res = detect_fan_out(tx, window="1h", min_distinct=5)
    assert len(res) == 1
    assert "SRC" in res[0].involved_account_ids


def test_busy_merchant_not_flagged():
    # 30 different customers, one payment every 2 hours: never 5 within 1h
    tx = make_tx([(f"t{i}", f"CUST{i}", "MERCHANT", 250, i * 120) for i in range(30)])
    assert detect_fan_in(tx, window="1h", min_distinct=5) == []


# ---- circular transactions -------------------------------------------------

def test_chronological_cycle_detected():
    tx = make_tx([
        ("t1", "A", "B", 100, 0),
        ("t2", "B", "C", 100, 10),
        ("t3", "C", "A", 100, 20),
    ])
    res = detect_cycles(build_graph(tx), min_len=3, max_len=4, window="72h")
    assert len(res) == 1
    assert res[0].pattern_type == "cycle"
    assert set(res[0].involved_account_ids) == {"A", "B", "C"}
    assert res[0].supporting_transaction_ids == ["t1", "t2", "t3"]


def test_cycle_with_broken_chronology_not_reported():
    # B->C happens before A->B, so the loop is not a real sequence of transfers
    tx = make_tx([
        ("t1", "A", "B", 100, 10),
        ("t2", "B", "C", 100, 5),
        ("t3", "C", "A", 100, 20),
    ])
    assert detect_cycles(build_graph(tx), min_len=3, max_len=4, window="72h") == []


def test_cycle_outside_time_window_not_reported():
    tx = make_tx([
        ("t1", "A", "B", 100, 0),
        ("t2", "B", "C", 100, 60),
        ("t3", "C", "A", 100, 6000),  # 100 hours later
    ])
    assert detect_cycles(build_graph(tx), min_len=3, max_len=4, window="72h") == []


# ---- layering --------------------------------------------------------------

def test_layering_chain_detected():
    tx = make_tx([
        ("t1", "A", "B", 100, 0),
        ("t2", "B", "C", 95, 10),
        ("t3", "C", "D", 90, 20),
    ])
    res = detect_layering(build_graph(tx), min_hops=3, max_hops=4, window="48h", ratio=(0.8, 1.05))
    assert len(res) == 1
    assert res[0].involved_account_ids == ["A", "B", "C", "D"]
    assert res[0].supporting_transaction_ids == ["t1", "t2", "t3"]


def test_layering_rejects_large_amount_drop():
    # B keeps 90% of A's money, but C keeps only 10% of what B received
    tx = make_tx([
        ("t1", "A", "B", 100, 0),
        ("t2", "B", "C", 10, 10),
        ("t3", "C", "D", 9, 20),
    ])
    assert detect_layering(build_graph(tx), min_hops=3, max_hops=4, window="48h", ratio=(0.8, 1.05)) == []


# ---- rapid forwarding ------------------------------------------------------

def test_rapid_forwarding_detected():
    tx = make_tx([
        ("t1", "SRC", "MULE", 1000, 0),
        ("t2", "MULE", "DST", 900, 5),
    ])
    res = detect_rapid_forwarding(tx, hold="30m", min_share=0.8)
    assert len(res) == 1
    assert res[0].involved_account_ids[1] == "MULE"


def test_slow_forwarding_not_flagged():
    tx = make_tx([
        ("t1", "SRC", "MULE", 1000, 0),
        ("t2", "MULE", "DST", 900, 180),
    ])
    assert detect_rapid_forwarding(tx, hold="30m", min_share=0.8) == []


# ---- integration and edge cases -------------------------------------------

def test_empty_dataset_returns_no_alerts():
    tx = make_tx([])
    assert detect_patterns(build_graph(tx), tx) == []


def test_evidence_is_serializable_and_complete():
    tx = make_tx([(f"t{i}", f"S{i}", "MULE", 100, i) for i in range(6)])
    res = detect_patterns(build_graph(tx), tx)
    assert res
    for ev in res:
        d = ev.to_dict()
        assert {
            "pattern_type",
            "involved_account_ids",
            "time_window",
            "supporting_transaction_ids",
            "short_explanation",
            "severity",
        } <= d.keys()


def test_is_chronological_helper():
    assert is_chronological([1, 2, 2, 3])
    assert not is_chronological([1, 3, 2])
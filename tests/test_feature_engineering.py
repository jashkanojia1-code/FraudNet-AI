"""Tests for account-level aggregation, rolling windows, and chronological pass-through."""

from __future__ import annotations

import math

import numpy as np
import pytest

from intelligence.contracts import assert_no_label_leakage
from intelligence.ml_engine.feature_engineering import (
    MODEL_FEATURE_COLUMNS,
    extract_account_features,
    select_model_features,
)


def test_distinct_counterparties_vs_raw_transaction_counts():
    # S1 sends 5 repeated transfers to M1; S2 sends 1 transfer to M1.
    txs = [
        {
            "transaction_id": f"T{i}",
            "timestamp": f"2026-12-20T10:0{i}:00Z",
            "source_account": "S1",
            "destination_account": "M1",
            "amount": 100.0,
            "currency": "USD",
        }
        for i in range(5)
    ] + [
        {
            "transaction_id": "T_S2",
            "timestamp": "2026-12-20T10:10:00Z",
            "source_account": "S2",
            "destination_account": "M1",
            "amount": 200.0,
            "currency": "USD",
        }
    ]
    feats = extract_account_features(txs).set_index("account_id")
    m1 = feats.loc["M1"]
    assert int(m1["in_tx_count"]) == 6
    assert int(m1["unique_in_counterparties"]) == 2
    assert float(m1["in_counterparty_diversity"]) == pytest.approx(2 / 6, abs=1e-4)
    assert float(m1["top_in_counterparty_share"]) == pytest.approx(5 / 6, abs=1e-4)


def test_rolling_window_and_chronological_rapid_pass_through():
    # MULE receives 1000 at 10:00, forwards 950 at 10:15 (delay 900s = 15m).
    # Also ensure an earlier outgoing tx at 09:00 BEFORE the 10:00 inflow is NOT matched!
    txs = [
        {
            "transaction_id": "PRE_OUT",
            "timestamp": "2026-12-20T09:00:00Z",
            "source_account": "MULE",
            "destination_account": "OLD_DST",
            "amount": 500.0,
            "currency": "USD",
        },
        {
            "transaction_id": "IN_1",
            "timestamp": "2026-12-20T10:00:00Z",
            "source_account": "SRC",
            "destination_account": "MULE",
            "amount": 1000.0,
            "currency": "USD",
        },
        {
            "transaction_id": "OUT_1",
            "timestamp": "2026-12-20T10:15:00Z",
            "source_account": "MULE",
            "destination_account": "DST",
            "amount": 950.0,
            "currency": "USD",
        },
    ]
    feats = extract_account_features(txs).set_index("account_id")
    mule = feats.loc["MULE"]
    assert float(mule["rapid_pass_through_inflow_ratio"]) == pytest.approx(0.95, abs=1e-4)
    # Outflow total is 500 + 950 = 1450; only 950 was preceded by an inflow!
    assert float(mule["rapid_pass_through_outflow_ratio"]) == pytest.approx(950 / 1450, abs=1e-4)
    assert float(mule["median_forwarding_delay_seconds"]) == pytest.approx(900.0, abs=1e-3)
    assert float(mule["rapid_forwarding_speed"]) == pytest.approx(1.0 / (1.0 + 0.25), abs=1e-4)


def test_long_holding_time_exceeding_horizon_not_counted_as_rapid_pass_through():
    # Receive 5000 on Day 1, forward 5000 48 hours later (> 24h matching horizon).
    txs = [
        {
            "transaction_id": "H1",
            "timestamp": "2026-12-20T10:00:00Z",
            "source_account": "SRC",
            "destination_account": "ACCT",
            "amount": 5000.0,
            "currency": "USD",
        },
        {
            "transaction_id": "H2",
            "timestamp": "2026-12-22T10:00:00Z",
            "source_account": "ACCT",
            "destination_account": "DST",
            "amount": 5000.0,
            "currency": "USD",
        },
    ]
    feats = extract_account_features(txs).set_index("account_id")
    row = feats.loc["ACCT"]
    assert float(row["rapid_pass_through_min_ratio"]) == 0.0
    assert float(row["rapid_forwarding_speed"]) == 0.0
    assert math.isnan(float(row["median_forwarding_delay_seconds"]))


def test_multi_currency_per_currency_pass_through_never_mixes_currencies():
    # ACCT receives 10,000 INR and sends 100 USD (different currencies, no FX).
    # Must NOT treat 100 USD as rapid pass-through of 10,000 INR!
    txs = [
        {
            "transaction_id": "C_IN",
            "timestamp": "2026-12-20T10:00:00Z",
            "source_account": "S_INR",
            "destination_account": "ACCT",
            "amount": 10000.0,
            "currency": "INR",
        },
        {
            "transaction_id": "C_OUT",
            "timestamp": "2026-12-20T10:05:00Z",
            "source_account": "ACCT",
            "destination_account": "D_USD",
            "amount": 100.0,
            "currency": "USD",
        },
    ]
    feats = extract_account_features(txs).set_index("account_id")
    row = feats.loc["ACCT"]
    assert bool(row["unconverted_multi_currency"]) is True
    assert float(row["rapid_pass_through_min_ratio"]) == 0.0
    assert float(row["rapid_forwarding_speed"]) == 0.0

    x = select_model_features(feats.reset_index())
    assert list(x.columns) == list(MODEL_FEATURE_COLUMNS)
    assert np.isfinite(x.to_numpy()).all()
    assert_no_label_leakage(x)

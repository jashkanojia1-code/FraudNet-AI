"""Tests for contracts, schema validation, FX guards, and label-leakage separation."""

from __future__ import annotations

import math

import pandas as pd
import pytest

from intelligence.contracts import (
    CurrencyConversionError,
    LabelLeakageError,
    SchemaValidationError,
    assert_no_label_leakage,
    canonicalize_account_id,
    extract_ground_truth_labels,
    normalize_transactions,
)
from intelligence.ml_engine.feature_engineering import extract_account_features
from risk_engine.explainer import build_detection_response_payload
from risk_engine.scorer import score_accounts


def test_canonicalize_account_id_with_and_without_bank():
    assert canonicalize_account_id("ACC1", "BANK_A") == "BANK_A:ACC1"
    assert canonicalize_account_id("BANK_A:ACC1", "BANK_A") == "BANK_A:ACC1"
    assert canonicalize_account_id("BANK_B:ACC2", None) == "BANK_B:ACC2"
    with pytest.raises(SchemaValidationError):
        canonicalize_account_id("", "BANK_A")


def test_preserves_parallel_transfers_with_distinct_tx_ids_and_sorts_utc():
    rows = [
        {
            "transaction_id": "TX2",
            "timestamp": "2026-12-20T15:40:00+05:30",  # 10:10 UTC
            "source_account": "ACC1",
            "destination_account": "ACC2",
            "source_bank": "B1",
            "destination_bank": "B2",
            "amount": 200.0,
            "currency": "usd",
        },
        {
            "transaction_id": "TX1",
            "timestamp": "2026-12-20T10:05:00Z",  # 10:05 UTC (earlier!)
            "source_account": "ACC1",
            "destination_account": "ACC2",
            "source_bank": "B1",
            "destination_bank": "B2",
            "amount": 150.0,
            "currency": "USD",
        },
        # Duplicate TX1 should be deduplicated, whereas TX2 (same pair, diff ID) stays.
        {
            "transaction_id": "TX1",
            "timestamp": "2026-12-20T10:05:00Z",
            "source_account": "ACC1",
            "destination_account": "ACC2",
            "source_bank": "B1",
            "destination_bank": "B2",
            "amount": 150.0,
            "currency": "USD",
        },
    ]
    df, res = normalize_transactions(rows)
    assert len(df) == 2
    assert df["transaction_id"].tolist() == ["TX1", "TX2"]
    assert df["source_account"].tolist() == ["B1:ACC1", "B1:ACC1"]
    assert df["destination_account"].tolist() == ["B2:ACC2", "B2:ACC2"]
    assert df["currency"].tolist() == ["USD", "USD"]
    assert res.currencies_present == ("USD",)


def test_bad_inputs_raise_schema_validation_errors():
    base = {
        "transaction_id": "TX1",
        "timestamp": "2026-12-20T10:00:00Z",
        "source_account": "A",
        "destination_account": "B",
        "amount": 100.0,
        "currency": "USD",
    }
    # Missing required column
    with pytest.raises(SchemaValidationError):
        normalize_transactions([{"transaction_id": "TX1", "amount": 10.0}])

    # Non-positive amount
    neg = dict(base, amount=-10.0)
    with pytest.raises(SchemaValidationError):
        normalize_transactions([neg])

    zero = dict(base, amount=0.0)
    with pytest.raises(SchemaValidationError):
        normalize_transactions([zero])

    # Non-numeric amount
    bad_amt = dict(base, amount="not-a-number")
    with pytest.raises(SchemaValidationError):
        normalize_transactions([bad_amt])

    # Unparseable timestamp
    bad_ts = dict(base, timestamp="32/13/2026")
    with pytest.raises(SchemaValidationError):
        normalize_transactions([bad_ts])


def test_mixed_currency_never_sums_without_fx_and_converts_with_fx():
    txs = [
        {
            "transaction_id": "MC1",
            "timestamp": "2026-12-20T10:00:00Z",
            "source_account": "S1",
            "destination_account": "HUB",
            "amount": 100.0,
            "currency": "USD",
        },
        {
            "transaction_id": "MC2",
            "timestamp": "2026-12-20T10:05:00Z",
            "source_account": "S2",
            "destination_account": "HUB",
            "amount": 8000.0,
            "currency": "INR",
        },
    ]

    with pytest.raises(CurrencyConversionError):
        normalize_transactions(txs, on_mixed_currency="error")

    feats_no_fx = extract_account_features(txs)
    hub_no_fx = feats_no_fx.set_index("account_id").loc["HUB"]
    assert bool(hub_no_fx["unconverted_multi_currency"]) is True
    assert math.isnan(float(hub_no_fx["total_inflow_amount"]))

    feats_with_fx = extract_account_features(
        txs, fx_rates={"USD": 1.0, "INR": 0.012}
    )
    hub_fx = feats_with_fx.set_index("account_id").loc["HUB"]
    assert bool(hub_fx["unconverted_multi_currency"]) is False
    assert float(hub_fx["total_inflow_amount"]) == pytest.approx(100.0 + 8000.0 * 0.012)


def test_label_leakage_guards_and_level_separation():
    txs = [
        {
            "transaction_id": "L1",
            "timestamp": "2026-12-20T10:00:00Z",
            "source_account": "A",
            "destination_account": "B",
            "amount": 500.0,
            "currency": "USD",
            "label": 1,
        }
    ]
    feats = extract_account_features(txs)
    assert "label" not in feats.columns
    assert_no_label_leakage(feats)

    leaked = feats.copy()
    leaked["label"] = 1
    with pytest.raises(LabelLeakageError):
        assert_no_label_leakage(leaked)
    with pytest.raises(LabelLeakageError):
        score_accounts(leaked, [])

    # Ensure account-level and transaction-level labels are not mixed.
    tx_labeled = pd.DataFrame([{"transaction_id": "L1", "tx_label": 1}])
    with pytest.raises(SchemaValidationError):
        extract_ground_truth_labels(tx_labeled, level="account", id_column="transaction_id")

    extracted_tx = extract_ground_truth_labels(tx_labeled, level="transaction")
    assert extracted_tx["label_level"].tolist() == ["transaction"]


def test_empty_dataset_produces_clean_empty_response():
    empty_df = pd.DataFrame(
        columns=[
            "transaction_id",
            "timestamp",
            "source_account",
            "destination_account",
            "amount",
            "currency",
            "dataset_source",
        ]
    )
    feats = extract_account_features(empty_df)
    assert feats.empty
    risks = score_accounts(feats, [])
    assert risks == []
    payload = build_detection_response_payload(risks, [])
    assert payload["alerts"] == []
    assert payload["summary"]["status"] == "empty_dataset"

"""Shared data preparation and per-account features for the graph engine."""
from __future__ import annotations

import pandas as pd

REQUIRED_COLUMNS = [
    "transaction_id",
    "timestamp",
    "source_account",
    "destination_account",
    "amount",
]


def validate_columns(transactions: pd.DataFrame) -> None:
    missing = [c for c in REQUIRED_COLUMNS if c not in transactions.columns]
    if missing:
        raise ValueError(f"transactions missing required columns: {missing}")


def prepare_transactions(transactions: pd.DataFrame) -> pd.DataFrame:
    """Return a cleaned copy: typed columns, UTC timestamps, sorted by time."""
    validate_columns(transactions)
    tx = transactions.copy()
    tx["transaction_id"] = tx["transaction_id"].astype(str)
    tx["source_account"] = tx["source_account"].astype(str)
    tx["destination_account"] = tx["destination_account"].astype(str)
    tx["amount"] = tx["amount"].astype(float)
    tx["timestamp"] = pd.to_datetime(tx["timestamp"], utc=True)
    tx = tx.sort_values(["timestamp", "transaction_id"]).reset_index(drop=True)
    return tx


def account_features(transactions: pd.DataFrame) -> pd.DataFrame:
    """
    Per-account counts and distinct counterparties.

    Raw transaction counts and distinct counterparties are kept separate on
    purpose: a busy merchant has high counts but may have ordinary behaviour.
    """
    tx = prepare_transactions(transactions)

    inbound = tx.groupby("destination_account").agg(
        in_count=("transaction_id", "count"),
        in_amount=("amount", "sum"),
        distinct_in_counterparties=("source_account", "nunique"),
    )
    outbound = tx.groupby("source_account").agg(
        out_count=("transaction_id", "count"),
        out_amount=("amount", "sum"),
        distinct_out_counterparties=("destination_account", "nunique"),
    )

    feats = inbound.join(outbound, how="outer").fillna(0)
    feats.index.name = "account_id"

    int_cols = [
        "in_count",
        "distinct_in_counterparties",
        "out_count",
        "distinct_out_counterparties",
    ]
    feats[int_cols] = feats[int_cols].astype(int)
    return feats
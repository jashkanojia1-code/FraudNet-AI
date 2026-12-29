"""Shared data contracts, schema validation, FX guards, and leakage protection.

Aligned with the FraudNet AI execution specification:
- Canonical transaction fields: transaction_id, timestamp, source_account,
  destination_account, amount, currency, dataset_source, and optional label.
- Canonical account ID format: ``bank_id:account_id`` when bank IDs exist.
- Strict separation between ground-truth labels (transaction-level vs
  account-level) and model feature inputs.
- Multi-currency guard: never sum amounts across distinct currencies without
  explicit FX conversion rates.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import math
import re
from typing import Any, Iterable, Mapping, Sequence

import numpy as np
import pandas as pd


CANONICAL_TRANSACTION_COLUMNS: tuple[str, ...] = (
    "transaction_id",
    "timestamp",
    "source_account",
    "destination_account",
    "amount",
    "currency",
    "dataset_source",
)

REQUIRED_TRANSACTION_COLUMNS: tuple[str, ...] = (
    "transaction_id",
    "timestamp",
    "source_account",
    "destination_account",
    "amount",
    "currency",
)

# Ground-truth / target column names that must NEVER enter feature engineering or ML models.
RESERVED_LABEL_COLUMNS: frozenset[str] = frozenset(
    {
        "label",
        "tx_label",
        "transaction_label",
        "account_label",
        "is_fraud",
        "fraud",
        "fraud_label",
        "ground_truth",
        "gt_label",
        "target",
        "y",
        "scenario_label",
        "expected_suspicious",
        "is_suspicious_gt",
    }
)

# Untrusted free-text transaction fields that must never enter model feature matrices.
UNTRUSTED_TEXT_COLUMNS: frozenset[str] = frozenset(
    {
        "description",
        "memo",
        "narrative",
        "reference",
        "note",
        "merchant_name",
        "counterparty_name",
        "account_name",
        "comments",
    }
)

RISK_BAND_THRESHOLDS: dict[str, tuple[float, float]] = {
    "LOW": (0.0, 40.0),
    "MEDIUM": (40.0, 70.0),
    "HIGH": (70.0, 100.0),
}

KNOWN_PATTERN_TYPES: tuple[str, ...] = (
    "cycle",
    "layering",
    "rapid_forwarding",
    "fan_in",
    "fan_out",
)

_SEVERITY_WORD_MAP: dict[str, float] = {
    "low": 0.30,
    "medium": 0.60,
    "med": 0.60,
    "high": 0.85,
    "critical": 0.95,
    "severe": 0.95,
}


class LabelLeakageError(ValueError):
    """Raised when ground-truth label columns are detected in model inputs."""


class CurrencyConversionError(ValueError):
    """Raised when multi-currency aggregation is requested without FX rates."""


class SchemaValidationError(ValueError):
    """Raised when input transaction data violates canonical contract rules."""


def canonicalize_account_id(
    account_id: Any,
    bank_id: Any | None = None,
) -> str:
    """Return canonical account identifier, preserving ``bank_id:account_id``.

    If ``bank_id`` is provided and ``account_id`` does not already start with
    ``"<bank_id>:"``, joins them as ``"<bank_id>:<account_id>"``.
    """
    if account_id is None or (isinstance(account_id, float) and math.isnan(account_id)):
        raise SchemaValidationError("Account identifier cannot be null or NaN.")
    acc = str(account_id).strip()
    if not acc:
        raise SchemaValidationError("Account identifier cannot be empty.")

    if bank_id is not None and not (isinstance(bank_id, float) and math.isnan(bank_id)):
        bank = str(bank_id).strip()
        if bank and not acc.startswith(f"{bank}:") and ":" not in acc:
            return f"{bank}:{acc}"
    return acc


def assert_no_label_leakage(
    columns_or_frame: pd.DataFrame | Iterable[str],
    context: str = "model_features",
) -> None:
    """Verify that no ground-truth label columns exist in feature tables/inputs."""
    if isinstance(columns_or_frame, pd.DataFrame):
        cols = [str(c) for c in columns_or_frame.columns]
    else:
        cols = [str(c) for c in columns_or_frame]

    leaked = sorted(
        col
        for col in cols
        if col.strip().lower() in RESERVED_LABEL_COLUMNS
        or col.strip().lower().startswith("label_")
        or col.strip().lower().endswith("_ground_truth")
    )
    if leaked:
        raise LabelLeakageError(
            f"Label leakage detected in {context}: forbidden columns present: {leaked}"
        )


def assert_no_untrusted_text_in_features(
    columns_or_frame: pd.DataFrame | Iterable[str],
    context: str = "model_features",
) -> None:
    """Verify untrusted transaction description/memo columns never enter model features."""
    if isinstance(columns_or_frame, pd.DataFrame):
        cols = [str(c) for c in columns_or_frame.columns]
    else:
        cols = [str(c) for c in columns_or_frame]

    present = sorted(col for col in cols if col.strip().lower() in UNTRUSTED_TEXT_COLUMNS)
    if present:
        raise SchemaValidationError(
            f"Untrusted text columns detected in {context} (must stay isolated from model features): {present}"
        )


def strip_label_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Return a copy of ``df`` with all reserved label columns removed."""
    if df.empty:
        drop_cols = [
            c
            for c in df.columns
            if str(c).strip().lower() in RESERVED_LABEL_COLUMNS
            or str(c).strip().lower().startswith("label_")
            or str(c).strip().lower().endswith("_ground_truth")
        ]
        return df.drop(columns=drop_cols, errors="ignore").copy()

    drop_cols = [
        c
        for c in df.columns
        if str(c).strip().lower() in RESERVED_LABEL_COLUMNS
        or str(c).strip().lower().startswith("label_")
        or str(c).strip().lower().endswith("_ground_truth")
    ]
    return df.drop(columns=drop_cols, errors="ignore").copy()


def _normalize_severity(raw_severity: Any) -> float:
    """Normalize evidence severity onto ``[0.0, 1.0]``."""
    if raw_severity is None:
        return 0.5
    if isinstance(raw_severity, str):
        word = raw_severity.strip().lower()
        if word in _SEVERITY_WORD_MAP:
            return _SEVERITY_WORD_MAP[word]
        try:
            raw_severity = float(word)
        except ValueError:
            return 0.5
    try:
        val = float(raw_severity)
    except (TypeError, ValueError):
        return 0.5
    if math.isnan(val) or math.isinf(val):
        return 0.5
    if val > 1.0 and val <= 100.0:
        val = val / 100.0
    return float(min(1.0, max(0.0, val)))


def _normalize_pattern_type(raw_type: Any) -> str:
    """Normalize pattern type labels from M2 detectors into canonical snake_case."""
    text = str(raw_type or "unknown").strip().lower()
    text = re.sub(r"[\s\-]+", "_", text)
    aliases = {
        "fanin": "fan_in",
        "fan_in_smurfing": "fan_in",
        "smurfing_fan_in": "fan_in",
        "fanout": "fan_out",
        "fan_out_dispersion": "fan_out",
        "multi_hop_layering": "layering",
        "layered_chain": "layering",
        "chain": "layering",
        "bounded_cycle": "cycle",
        "circular_transaction": "cycle",
        "circular_flow": "cycle",
        "round_trip": "cycle",
        "rapid_movement": "rapid_forwarding",
        "pass_through": "rapid_forwarding",
        "rapid_pass_through": "rapid_forwarding",
    }
    return aliases.get(text, text)


def normalize_evidence_item(item: Mapping[str, Any]) -> dict[str, Any]:
    """Validate and normalize a single M2 pattern evidence object.

    Preserves the required fields from the kickoff contract:
    ``pattern_type``, ``involved_account_ids``, ``time_window``,
    ``supporting_transaction_ids``, ``short_explanation``, and ``severity``.
    """
    raw_accounts = item.get("involved_account_ids", []) or []
    if isinstance(raw_accounts, str):
        raw_accounts = [raw_accounts]
    involved_accounts = list(
        dict.fromkeys(str(a).strip() for a in raw_accounts if str(a).strip())
    )

    raw_txs = item.get("supporting_transaction_ids", []) or []
    if isinstance(raw_txs, str):
        raw_txs = [raw_txs]
    supporting_txs = list(
        dict.fromkeys(str(t).strip() for t in raw_txs if str(t).strip())
    )

    pattern_type = _normalize_pattern_type(item.get("pattern_type", "unknown"))
    severity = _normalize_severity(item.get("severity", 0.5))
    time_window = item.get("time_window")
    short_explanation = str(item.get("short_explanation", "") or "").strip()
    if not short_explanation:
        short_explanation = (
            f"Detected {pattern_type.replace('_', ' ')} across "
            f"{len(involved_accounts)} account(s) and {len(supporting_txs)} transaction(s)."
        )

    normalized = dict(item)
    normalized.update(
        {
            "pattern_type": pattern_type,
            "involved_account_ids": involved_accounts,
            "time_window": time_window,
            "supporting_transaction_ids": supporting_txs,
            "short_explanation": short_explanation,
            "severity": round(severity, 4),
        }
    )
    return normalized


def normalize_evidence_list(
    evidence: Iterable[Mapping[str, Any]] | None,
) -> list[dict[str, Any]]:
    """Normalize an iterable of pattern evidence mappings."""
    if not evidence:
        return []
    return [normalize_evidence_item(item) for item in evidence]


@dataclass(frozen=True)
class CurrencyResolution:
    """Metadata describing how transaction currencies were handled."""

    currencies_present: tuple[str, ...]
    base_currency: str
    fx_applied: bool
    unconverted_multi_currency: bool
    rates_used: dict[str, float] = field(default_factory=dict)


def normalize_transactions(
    transactions: pd.DataFrame | Sequence[Mapping[str, Any]] | None,
    *,
    fx_rates: Mapping[str, float] | None = None,
    base_currency: str = "USD",
    on_mixed_currency: str = "per_currency",
    strict_validation: bool = True,
    deduplicate_transaction_ids: bool = True,
    max_rows: int = 100_000,
) -> tuple[pd.DataFrame, CurrencyResolution]:
    """Validate, clean, sort, and currency-guard canonical transaction inputs.

    Rules enforced:
    1. Empty input returns an empty canonical DataFrame (never fabricates rows).
    2. Ground-truth label columns and untrusted free-text descriptions are stripped
       so neither can enter numerical features.
    3. Multiple transfers between the same two accounts are preserved whenever
       ``transaction_id`` values differ.
    4. Timestamps are parsed consistently as UTC and rows are sorted by
       ``(timestamp, transaction_id)`` before temporal analysis.
    5. Amounts must be finite and strictly positive (``> 0``).
    6. Distinct currencies are NEVER summed without explicit ``fx_rates``.
    """
    base_ccy = str(base_currency or "USD").strip().upper()

    if transactions is None:
        df = pd.DataFrame(columns=list(CANONICAL_TRANSACTION_COLUMNS))
    elif isinstance(transactions, pd.DataFrame):
        df = transactions.copy()
    else:
        df = pd.DataFrame(list(transactions))

    if len(df) > max_rows:
        raise SchemaValidationError(
            f"Transaction count ({len(df)}) exceeds maximum allowed limit ({max_rows})."
        )

    if df.empty:
        empty_cols = list(CANONICAL_TRANSACTION_COLUMNS) + ["amount_base", "currency_normalized"]
        empty_df = pd.DataFrame(columns=empty_cols)
        return empty_df, CurrencyResolution(
            currencies_present=(),
            base_currency=base_ccy,
            fx_applied=False,
            unconverted_multi_currency=False,
            rates_used={},
        )

    # Strip any ground-truth label columns and untrusted text columns immediately.
    df = strip_label_columns(df)
    untrusted_cols = [c for c in df.columns if str(c).strip().lower() in UNTRUSTED_TEXT_COLUMNS]
    if untrusted_cols:
        df = df.drop(columns=untrusted_cols, errors="ignore").copy()

    missing_cols = [c for c in REQUIRED_TRANSACTION_COLUMNS if c not in df.columns]
    if missing_cols:
        raise SchemaValidationError(
            f"Missing required canonical transaction column(s): {missing_cols}"
        )

    if "dataset_source" not in df.columns:
        df["dataset_source"] = "unspecified"
    else:
        df["dataset_source"] = df["dataset_source"].fillna("unspecified").astype(str)

    # Canonicalize bank_id:account_id if bank columns exist.
    src_banks = df["source_bank"] if "source_bank" in df.columns else [None] * len(df)
    dst_banks = df["destination_bank"] if "destination_bank" in df.columns else [None] * len(df)

    df["source_account"] = [
        canonicalize_account_id(acc, bank)
        for acc, bank in zip(df["source_account"], src_banks)
    ]
    df["destination_account"] = [
        canonicalize_account_id(acc, bank)
        for acc, bank in zip(df["destination_account"], dst_banks)
    ]

    # Validate transaction_id.
    if df["transaction_id"].isna().any():
        raise SchemaValidationError("transaction_id contains null values.")
    df["transaction_id"] = df["transaction_id"].astype(str).str.strip()
    if (df["transaction_id"] == "").any():
        raise SchemaValidationError("transaction_id contains empty strings.")

    if df["transaction_id"].duplicated().any():
        if deduplicate_transaction_ids:
            df = df.drop_duplicates(subset=["transaction_id"], keep="first").copy()
        elif strict_validation:
            dups = df.loc[df["transaction_id"].duplicated(), "transaction_id"].tolist()[:5]
            raise SchemaValidationError(
                f"Duplicate transaction_id values detected (e.g. {dups})."
            )

    # Parse timestamps consistently in UTC with explicit nanosecond unit.
    parsed_ts = pd.to_datetime(
        df["timestamp"], format="ISO8601", utc=True, errors="coerce"
    )
    if parsed_ts.isna().any():
        bad_idx = df.index[parsed_ts.isna()].tolist()[:5]
        raise SchemaValidationError(
            f"Unparseable ISO timestamp(s) at row index(es): {bad_idx}"
        )
    df["timestamp"] = parsed_ts.dt.as_unit("ns")

    # Validate numeric positive amounts.
    numeric_amt = pd.to_numeric(df["amount"], errors="coerce")
    if numeric_amt.isna().any() or not np.isfinite(numeric_amt).all():
        raise SchemaValidationError("amount contains null, non-numeric, or non-finite values.")
    if (numeric_amt <= 0).any():
        raise SchemaValidationError("amount must be strictly positive (> 0).")
    df["amount"] = numeric_amt.astype(float)

    # Validate currencies and guard against cross-currency summation without FX.
    if df["currency"].isna().any():
        raise SchemaValidationError("currency contains null values.")
    df["currency"] = df["currency"].astype(str).str.strip().str.upper()
    if (df["currency"] == "").any():
        raise SchemaValidationError("currency contains empty strings.")

    currencies_present = tuple(sorted(df["currency"].unique().tolist()))

    if fx_rates is not None:
        norm_rates = {str(k).strip().upper(): float(v) for k, v in fx_rates.items()}
        if base_ccy not in norm_rates:
            norm_rates[base_ccy] = 1.0
        missing_fx = [c for c in currencies_present if c not in norm_rates]
        if missing_fx:
            raise CurrencyConversionError(
                f"Missing fx_rates entry for currency/currencies: {missing_fx}"
            )
        invalid_fx = [c for c, r in norm_rates.items() if not math.isfinite(r) or r <= 0]
        if invalid_fx:
            raise CurrencyConversionError(
                f"FX rates must be finite and positive; invalid for: {invalid_fx}"
            )
        df["amount_base"] = df["amount"] * df["currency"].map(norm_rates)
        df["currency_normalized"] = True
        resolution = CurrencyResolution(
            currencies_present=currencies_present,
            base_currency=base_ccy,
            fx_applied=True,
            unconverted_multi_currency=False,
            rates_used={c: norm_rates[c] for c in currencies_present},
        )
    elif len(currencies_present) == 1:
        single_ccy = currencies_present[0]
        df["amount_base"] = df["amount"]
        df["currency_normalized"] = True
        resolution = CurrencyResolution(
            currencies_present=currencies_present,
            base_currency=single_ccy,
            fx_applied=False,
            unconverted_multi_currency=False,
            rates_used={single_ccy: 1.0},
        )
    else:
        if on_mixed_currency == "error":
            raise CurrencyConversionError(
                f"Multiple currencies {list(currencies_present)} present without fx_rates. "
                "Cannot sum different currencies without conversion."
            )
        if on_mixed_currency != "per_currency":
            raise ValueError(
                f"Unsupported on_mixed_currency mode: {on_mixed_currency!r}. "
                "Use 'per_currency' or 'error'."
            )
        # Never fabricate FX rates: leave amount_base as NaN so downstream aggregation
        # strictly computes per-currency metrics without summing across currencies.
        df["amount_base"] = np.nan
        df["currency_normalized"] = False
        resolution = CurrencyResolution(
            currencies_present=currencies_present,
            base_currency="MIXED_UNCONVERTED",
            fx_applied=False,
            unconverted_multi_currency=True,
            rates_used={},
        )

    # Sort strictly chronologically before temporal analysis.
    df = df.sort_values(["timestamp", "transaction_id"], kind="mergesort").reset_index(
        drop=True
    )
    return df, resolution


def extract_ground_truth_labels(
    data: pd.DataFrame | Sequence[Mapping[str, Any]],
    *,
    level: str,
    id_column: str | None = None,
    label_column: str | None = None,
) -> pd.DataFrame:
    """Explicitly separate ground-truth labels at either 'account' or 'transaction' level.

    Enforces the kickoff contract rule:
    "Labels may be transaction-level or account-level; do not mix them."
    """
    if level not in {"account", "transaction"}:
        raise ValueError("level must be 'account' or 'transaction'.")

    df = data.copy() if isinstance(data, pd.DataFrame) else pd.DataFrame(list(data))
    if df.empty:
        key_col = id_column or ("account_id" if level == "account" else "transaction_id")
        return pd.DataFrame(columns=[key_col, "ground_truth_label", "label_level"])

    if level == "account":
        key_col = id_column or "account_id"
        candidate_cols = (
            [label_column]
            if label_column
            else ["account_label", "label", "is_fraud", "ground_truth"]
        )
        forbidden_other = {"tx_label", "transaction_label"}
    else:
        key_col = id_column or "transaction_id"
        candidate_cols = (
            [label_column]
            if label_column
            else ["tx_label", "transaction_label", "label", "is_fraud", "ground_truth"]
        )
        forbidden_other = {"account_label"}

    if key_col not in df.columns:
        raise SchemaValidationError(f"Expected ID column {key_col!r} for {level}-level labels.")

    if label_column is None:
        present_other = [c for c in forbidden_other if c in df.columns]
        has_expected = any(c in df.columns for c in candidate_cols)
        if present_other and not has_expected:
            raise SchemaValidationError(
                f"Requested {level}-level labels, but only found {present_other}. "
                "Do not mix transaction-level and account-level labels."
            )

    chosen = next((c for c in candidate_cols if c in df.columns), None)
    if chosen is None:
        raise SchemaValidationError(
            f"No {level}-level label column found among {candidate_cols}."
        )

    out = df[[key_col, chosen]].copy()
    out = out.rename(columns={chosen: "ground_truth_label"})
    out["label_level"] = level
    return out

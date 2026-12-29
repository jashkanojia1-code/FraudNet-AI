"""Account-level temporal, counterparty, and pass-through feature engineering.

Design guarantees for FraudNet AI:
1. Ground-truth label columns are stripped immediately via ``contracts.normalize_transactions``
   and guarded via ``contracts.assert_no_label_leakage`` before any ML usage.
2. Transactions are sorted strictly chronologically in UTC before sliding-window
   and inflow->outflow matching computations.
3. Distinct counterparties are tracked separately from raw transaction counts.
4. Multi-currency safety: different currencies are NEVER summed without explicit
   ``fx_rates``. Pass-through and symmetry ratios are computed per currency
   when FX rates are not supplied, and raw cross-currency sums are set to NaN.
5. Pass-through rapid-movement features pair outgoing transfers against recent
   preceding incoming transfers in chronological order rather than relying on
   naive account-level average holding time.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
import math
from typing import Any, Mapping, Sequence

import numpy as np
import pandas as pd

from intelligence.contracts import (
    CurrencyResolution,
    UNTRUSTED_TEXT_COLUMNS,
    assert_no_label_leakage,
    assert_no_untrusted_text_in_features,
    normalize_transactions,
)
from security.prompt_guard import inspect_and_sanitize_text


@dataclass(frozen=True)
class FeatureConfig:
    """Configuration for account-level temporal and pass-through extraction."""

    short_window_seconds: int = 3600  # 1 hour
    day_window_seconds: int = 86400  # 24 hours
    rapid_forward_window_seconds: int = 4 * 3600  # 4 hours
    matching_horizon_seconds: int = 24 * 3600  # 24 hours
    base_currency: str = "USD"
    on_mixed_currency: str = "per_currency"


MODEL_FEATURE_COLUMNS: tuple[str, ...] = (
    "log1p_in_tx_count",
    "log1p_out_tx_count",
    "log1p_total_tx_count",
    "log1p_unique_in_counterparties",
    "log1p_unique_out_counterparties",
    "log1p_unique_total_counterparties",
    "in_counterparty_diversity",
    "out_counterparty_diversity",
    "top_in_counterparty_share",
    "top_out_counterparty_share",
    "bidirectional_counterparty_ratio",
    "in_out_tx_balance",
    "active_span_hours",
    "tx_per_active_hour",
    "log1p_max_in_tx_1h",
    "log1p_max_out_tx_1h",
    "log1p_max_unique_in_1h",
    "log1p_max_unique_out_1h",
    "log1p_max_in_tx_24h",
    "log1p_max_out_tx_24h",
    "in_burst_concentration_1h",
    "out_burst_concentration_1h",
    "in_interarrival_cv",
    "out_interarrival_cv",
    "in_amount_cv",
    "out_amount_cv",
    "round_amount_tx_ratio",
    "net_retention_ratio",
    "out_in_amount_symmetry",
    "rapid_pass_through_inflow_ratio",
    "rapid_pass_through_outflow_ratio",
    "rapid_pass_through_min_ratio",
    "rapid_pass_through_tx_fraction",
    "rapid_forwarding_speed",
)

DESCRIPTIVE_FEATURE_COLUMNS: tuple[str, ...] = (
    "account_id",
    "primary_currency",
    "distinct_currency_count",
    "currencies_used",
    "unconverted_multi_currency",
    "in_tx_count",
    "out_tx_count",
    "total_tx_count",
    "unique_in_counterparties",
    "unique_out_counterparties",
    "unique_total_counterparties",
    "in_counterparty_diversity",
    "out_counterparty_diversity",
    "top_in_counterparty_share",
    "top_out_counterparty_share",
    "bidirectional_counterparty_ratio",
    "in_out_tx_balance",
    "active_span_hours",
    "tx_per_active_hour",
    "max_in_tx_1h",
    "max_out_tx_1h",
    "max_unique_in_1h",
    "max_unique_out_1h",
    "max_in_tx_24h",
    "max_out_tx_24h",
    "max_unique_in_24h",
    "max_unique_out_24h",
    "in_burst_concentration_1h",
    "out_burst_concentration_1h",
    "in_interarrival_cv",
    "out_interarrival_cv",
    "total_inflow_amount",
    "total_outflow_amount",
    "net_flow_amount",
    "avg_in_amount",
    "avg_out_amount",
    "in_amount_cv",
    "out_amount_cv",
    "round_amount_tx_ratio",
    "net_retention_ratio",
    "out_in_amount_symmetry",
    "rapid_pass_through_inflow_ratio",
    "rapid_pass_through_outflow_ratio",
    "rapid_pass_through_min_ratio",
    "rapid_pass_through_tx_fraction",
    "rapid_forwarding_speed",
    "median_forwarding_delay_seconds",
)


def _sliding_window_max(
    timestamps_ns: np.ndarray,
    peers: Sequence[str],
    window_seconds: int,
) -> tuple[int, int]:
    """Return ``(max_tx_count, max_unique_peers)`` across any rolling ``window_seconds``."""
    n = len(timestamps_ns)
    if n == 0:
        return 0, 0
    window_ns = int(window_seconds) * 1_000_000_000
    peer_counts: dict[str, int] = {}
    left = 0
    max_tx = 0
    max_unique = 0

    for right in range(n):
        p_right = peers[right]
        peer_counts[p_right] = peer_counts.get(p_right, 0) + 1
        while timestamps_ns[right] - timestamps_ns[left] > window_ns:
            p_left = peers[left]
            cnt = peer_counts[p_left] - 1
            if cnt <= 0:
                del peer_counts[p_left]
            else:
                peer_counts[p_left] = cnt
            left += 1
        curr_tx = right - left + 1
        curr_unique = len(peer_counts)
        if curr_tx > max_tx:
            max_tx = curr_tx
        if curr_unique > max_unique:
            max_unique = curr_unique
    return max_tx, max_unique


def _interarrival_cv(timestamps_ns: np.ndarray) -> float:
    """Coefficient of variation of inter-event intervals in seconds."""
    if len(timestamps_ns) < 3:
        return 0.0
    diffs = np.diff(timestamps_ns).astype(np.float64) / 1_000_000_000.0
    mean_val = float(np.mean(diffs))
    if mean_val <= 1e-9:
        return 0.0
    std_val = float(np.std(diffs, ddof=0))
    return float(min(10.0, max(0.0, std_val / mean_val)))


def _amount_cv(amounts: np.ndarray) -> float:
    """Coefficient of variation of transaction amounts (returns 0.0 when < 2 rows)."""
    if len(amounts) < 2:
        return 0.0
    mean_val = float(np.mean(amounts))
    if mean_val <= 1e-12:
        return 0.0
    std_val = float(np.std(amounts, ddof=0))
    return float(min(10.0, max(0.0, std_val / mean_val)))


def _round_amount_ratio(amounts: np.ndarray) -> float:
    """Fraction of amounts >= 100 that are exact multiples of 100."""
    if len(amounts) == 0:
        return 0.0
    is_round = (amounts >= 100.0) & (np.abs(amounts % 100.0) <= 1e-6)
    return float(np.mean(is_round))


def _compute_single_currency_flow_metrics(
    in_ts_sec: np.ndarray,
    in_amt: np.ndarray,
    out_ts_sec: np.ndarray,
    out_amt: np.ndarray,
    *,
    rapid_window_seconds: int,
    matching_horizon_seconds: int,
) -> dict[str, float]:
    """Chronological FIFO pairing of outgoing transfers against preceding inflows."""
    total_in = float(np.sum(in_amt)) if len(in_amt) > 0 else 0.0
    total_out = float(np.sum(out_amt)) if len(out_amt) > 0 else 0.0

    max_flow = max(total_in, total_out)
    if max_flow <= 0.0:
        return {
            "total_in": 0.0,
            "total_out": 0.0,
            "net_retention_ratio": 1.0,
            "out_in_amount_symmetry": 0.0,
            "rapid_in_ratio": 0.0,
            "rapid_out_ratio": 0.0,
            "rapid_tx_fraction": 0.0,
            "median_delay_sec": float("nan"),
            "tx_weight": float(len(in_amt) + len(out_amt)),
        }

    net_retention_ratio = abs(total_in - total_out) / max_flow
    out_in_symmetry = (min(total_in, total_out) / max_flow) if (total_in > 0 and total_out > 0) else 0.0

    if len(in_amt) == 0 or len(out_amt) == 0:
        return {
            "total_in": total_in,
            "total_out": total_out,
            "net_retention_ratio": float(net_retention_ratio),
            "out_in_amount_symmetry": float(out_in_symmetry),
            "rapid_in_ratio": 0.0,
            "rapid_out_ratio": 0.0,
            "rapid_tx_fraction": 0.0,
            "median_delay_sec": float("nan"),
            "tx_weight": float(len(in_amt) + len(out_amt)),
        }

    in_queue: deque[list[float]] = deque()
    in_idx = 0
    n_in = len(in_amt)

    rapid_matched_amt = 0.0
    rapid_out_tx_count = 0
    rapid_delays: list[float] = []

    for o_idx in range(len(out_amt)):
        t_out = float(out_ts_sec[o_idx])
        amt_out = float(out_amt[o_idx])

        while in_idx < n_in and float(in_ts_sec[in_idx]) <= t_out:
            in_queue.append([float(in_ts_sec[in_idx]), float(in_amt[in_idx])])
            in_idx += 1

        while in_queue and (t_out - in_queue[0][0]) > matching_horizon_seconds:
            in_queue.popleft()

        remaining = amt_out
        matched_rapid_this_tx = 0.0

        while remaining > 1e-9 and in_queue:
            t_in, avail_in = in_queue[0]
            take = min(remaining, avail_in)
            delay = max(0.0, t_out - t_in)
            if delay <= rapid_window_seconds:
                matched_rapid_this_tx += take
                rapid_delays.append(delay)
            remaining -= take
            if avail_in - take <= 1e-9:
                in_queue.popleft()
            else:
                in_queue[0][1] = avail_in - take

        rapid_matched_amt += matched_rapid_this_tx
        if matched_rapid_this_tx >= 0.5 * amt_out:
            rapid_out_tx_count += 1

    rapid_in_ratio = min(1.0, rapid_matched_amt / total_in) if total_in > 0 else 0.0
    rapid_out_ratio = min(1.0, rapid_matched_amt / total_out) if total_out > 0 else 0.0
    rapid_tx_fraction = rapid_out_tx_count / len(out_amt)
    median_delay = float(np.median(rapid_delays)) if rapid_delays else float("nan")

    return {
        "total_in": total_in,
        "total_out": total_out,
        "net_retention_ratio": float(net_retention_ratio),
        "out_in_amount_symmetry": float(out_in_symmetry),
        "rapid_in_ratio": float(rapid_in_ratio),
        "rapid_out_ratio": float(rapid_out_ratio),
        "rapid_tx_fraction": float(rapid_tx_fraction),
        "median_delay_sec": median_delay,
        "tx_weight": float(len(in_amt) + len(out_amt)),
    }


def _compute_account_row(
    account_id: str,
    in_df: pd.DataFrame,
    out_df: pd.DataFrame,
    *,
    currency_resolution: CurrencyResolution,
    cfg: FeatureConfig,
) -> dict[str, Any]:
    """Compute all descriptive and ML features for one canonical account."""
    in_tx_count = int(len(in_df))
    out_tx_count = int(len(out_df))
    total_tx_count = in_tx_count + out_tx_count

    in_peers_list = in_df["source_account"].tolist() if in_tx_count else []
    out_peers_list = out_df["destination_account"].tolist() if out_tx_count else []

    in_peer_set = set(in_peers_list)
    out_peer_set = set(out_peers_list)
    all_peer_set = in_peer_set | out_peer_set

    unique_in = len(in_peer_set)
    unique_out = len(out_peer_set)
    unique_total = len(all_peer_set)

    in_diversity = float(unique_in / in_tx_count) if in_tx_count > 0 else 0.0
    out_diversity = float(unique_out / out_tx_count) if out_tx_count > 0 else 0.0

    if in_tx_count > 0:
        top_in_share = float(in_df["source_account"].value_counts().iloc[0] / in_tx_count)
    else:
        top_in_share = 0.0
    if out_tx_count > 0:
        top_out_share = float(out_df["destination_account"].value_counts().iloc[0] / out_tx_count)
    else:
        top_out_share = 0.0

    bidirectional_ratio = (
        float(len(in_peer_set & out_peer_set) / unique_total) if unique_total > 0 else 0.0
    )
    in_out_tx_balance = (
        float(min(in_tx_count, out_tx_count) / max(in_tx_count, out_tx_count))
        if max(in_tx_count, out_tx_count) > 0
        else 0.0
    )

    # Timestamps in nanoseconds (explicit unit conversion for pandas 3+ compatibility).
    in_ts_ns = (
        in_df["timestamp"].dt.as_unit("ns").astype("int64").to_numpy()
        if in_tx_count
        else np.array([], dtype=np.int64)
    )
    out_ts_ns = (
        out_df["timestamp"].dt.as_unit("ns").astype("int64").to_numpy()
        if out_tx_count
        else np.array([], dtype=np.int64)
    )
    all_ts_ns = np.concatenate([in_ts_ns, out_ts_ns])
    if len(all_ts_ns) >= 2:
        active_span_hours = float((int(np.max(all_ts_ns)) - int(np.min(all_ts_ns))) / 3_600_000_000_000.0)
    else:
        active_span_hours = 0.0
    tx_per_active_hour = float(total_tx_count / max(1.0, active_span_hours))

    max_in_1h, max_uniq_in_1h = _sliding_window_max(in_ts_ns, in_peers_list, cfg.short_window_seconds)
    max_out_1h, max_uniq_out_1h = _sliding_window_max(out_ts_ns, out_peers_list, cfg.short_window_seconds)
    max_in_24h, max_uniq_in_24h = _sliding_window_max(in_ts_ns, in_peers_list, cfg.day_window_seconds)
    max_out_24h, max_uniq_out_24h = _sliding_window_max(out_ts_ns, out_peers_list, cfg.day_window_seconds)

    in_burst_1h = float(max_in_1h / in_tx_count) if in_tx_count > 0 else 0.0
    out_burst_1h = float(max_out_1h / out_tx_count) if out_tx_count > 0 else 0.0

    in_interarrival_cv = _interarrival_cv(in_ts_ns)
    out_interarrival_cv = _interarrival_cv(out_ts_ns)

    # Currency handling: never sum dissimilar currencies without FX conversion!
    in_ccys = in_df["currency"].tolist() if in_tx_count else []
    out_ccys = out_df["currency"].tolist() if out_tx_count else []
    acct_ccys = sorted(set(in_ccys) | set(out_ccys))
    distinct_currency_count = len(acct_ccys)

    if in_ccys or out_ccys:
        ccy_series = pd.Series(in_ccys + out_ccys)
        primary_currency = str(ccy_series.value_counts().index[0])
    else:
        primary_currency = currency_resolution.base_currency

    acct_unconverted_multi = (
        distinct_currency_count > 1 and not currency_resolution.fx_applied
    )

    if not acct_unconverted_multi:
        in_amts = in_df["amount_base"].to_numpy(dtype=np.float64) if in_tx_count else np.array([], dtype=np.float64)
        out_amts = out_df["amount_base"].to_numpy(dtype=np.float64) if out_tx_count else np.array([], dtype=np.float64)
        all_amts = np.concatenate([in_amts, out_amts])

        total_inflow_amount = float(np.sum(in_amts)) if in_tx_count else 0.0
        total_outflow_amount = float(np.sum(out_amts)) if out_tx_count else 0.0
        net_flow_amount = total_inflow_amount - total_outflow_amount
        avg_in_amount = float(np.mean(in_amts)) if in_tx_count else 0.0
        avg_out_amount = float(np.mean(out_amts)) if out_tx_count else 0.0
        in_amount_cv = _amount_cv(in_amts)
        out_amount_cv = _amount_cv(out_amts)
        round_amount_ratio = _round_amount_ratio(all_amts)

        flow = _compute_single_currency_flow_metrics(
            in_ts_ns.astype(np.float64) / 1e9,
            in_amts,
            out_ts_ns.astype(np.float64) / 1e9,
            out_amts,
            rapid_window_seconds=cfg.rapid_forward_window_seconds,
            matching_horizon_seconds=cfg.matching_horizon_seconds,
        )
        net_retention_ratio = flow["net_retention_ratio"]
        out_in_symmetry = flow["out_in_amount_symmetry"]
        rapid_in_ratio = flow["rapid_in_ratio"]
        rapid_out_ratio = flow["rapid_out_ratio"]
        rapid_tx_fraction = flow["rapid_tx_fraction"]
        median_delay_sec = flow["median_delay_sec"]
    else:
        # Multi-currency without FX conversion:
        # Suppress cross-currency totals (NaN) and compute dimensionless metrics strictly per currency!
        total_inflow_amount = float("nan")
        total_outflow_amount = float("nan")
        net_flow_amount = float("nan")
        avg_in_amount = float("nan")
        avg_out_amount = float("nan")

        per_ccy_flows: list[dict[str, float]] = []
        in_cvs: list[tuple[float, int]] = []
        out_cvs: list[tuple[float, int]] = []
        round_ratios: list[tuple[float, int]] = []

        for ccy in acct_ccys:
            c_in = in_df[in_df["currency"] == ccy]
            c_out = out_df[out_df["currency"] == ccy]
            c_in_amts = c_in["amount"].to_numpy(dtype=np.float64) if len(c_in) else np.array([], dtype=np.float64)
            c_out_amts = c_out["amount"].to_numpy(dtype=np.float64) if len(c_out) else np.array([], dtype=np.float64)
            c_in_ts = (
                c_in["timestamp"].dt.as_unit("ns").astype("int64").to_numpy(dtype=np.float64) / 1e9
                if len(c_in)
                else np.array([], dtype=np.float64)
            )
            c_out_ts = (
                c_out["timestamp"].dt.as_unit("ns").astype("int64").to_numpy(dtype=np.float64) / 1e9
                if len(c_out)
                else np.array([], dtype=np.float64)
            )

            if len(c_in_amts) >= 2:
                in_cvs.append((_amount_cv(c_in_amts), len(c_in_amts)))
            if len(c_out_amts) >= 2:
                out_cvs.append((_amount_cv(c_out_amts), len(c_out_amts)))
            c_all = np.concatenate([c_in_amts, c_out_amts])
            if len(c_all) > 0:
                round_ratios.append((_round_amount_ratio(c_all), len(c_all)))

            per_ccy_flows.append(
                _compute_single_currency_flow_metrics(
                    c_in_ts,
                    c_in_amts,
                    c_out_ts,
                    c_out_amts,
                    rapid_window_seconds=cfg.rapid_forward_window_seconds,
                    matching_horizon_seconds=cfg.matching_horizon_seconds,
                )
            )

        in_amount_cv = (
            float(sum(v * w for v, w in in_cvs) / sum(w for _, w in in_cvs)) if in_cvs else 0.0
        )
        out_amount_cv = (
            float(sum(v * w for v, w in out_cvs) / sum(w for _, w in out_cvs)) if out_cvs else 0.0
        )
        round_amount_ratio = (
            float(sum(v * w for v, w in round_ratios) / sum(w for _, w in round_ratios))
            if round_ratios
            else 0.0
        )

        weights = [max(1.0, f["tx_weight"]) for f in per_ccy_flows]
        w_sum = sum(weights)
        net_retention_ratio = float(
            sum(f["net_retention_ratio"] * w for f, w in zip(per_ccy_flows, weights)) / w_sum
        )
        out_in_symmetry = float(
            sum(f["out_in_amount_symmetry"] * w for f, w in zip(per_ccy_flows, weights)) / w_sum
        )
        # Preserve rapid pass-through visibility if concentrated in any single currency slice.
        rapid_in_ratio = float(max(f["rapid_in_ratio"] for f in per_ccy_flows))
        rapid_out_ratio = float(max(f["rapid_out_ratio"] for f in per_ccy_flows))
        rapid_tx_fraction = float(max(f["rapid_tx_fraction"] for f in per_ccy_flows))
        valid_delays = [
            f["median_delay_sec"] for f in per_ccy_flows if not math.isnan(f["median_delay_sec"])
        ]
        median_delay_sec = float(min(valid_delays)) if valid_delays else float("nan")

    rapid_min_ratio = float(min(rapid_in_ratio, rapid_out_ratio))
    if math.isnan(median_delay_sec):
        rapid_forwarding_speed = 0.0
    else:
        delay_hours = max(0.0, median_delay_sec / 3600.0)
        rapid_forwarding_speed = float(1.0 / (1.0 + delay_hours))

    row: dict[str, Any] = {
        "account_id": account_id,
        "primary_currency": primary_currency,
        "distinct_currency_count": distinct_currency_count,
        "currencies_used": ",".join(acct_ccys),
        "unconverted_multi_currency": bool(acct_unconverted_multi),
        "in_tx_count": in_tx_count,
        "out_tx_count": out_tx_count,
        "total_tx_count": total_tx_count,
        "unique_in_counterparties": unique_in,
        "unique_out_counterparties": unique_out,
        "unique_total_counterparties": unique_total,
        "in_counterparty_diversity": round(in_diversity, 6),
        "out_counterparty_diversity": round(out_diversity, 6),
        "top_in_counterparty_share": round(top_in_share, 6),
        "top_out_counterparty_share": round(top_out_share, 6),
        "bidirectional_counterparty_ratio": round(bidirectional_ratio, 6),
        "in_out_tx_balance": round(in_out_tx_balance, 6),
        "active_span_hours": round(active_span_hours, 6),
        "tx_per_active_hour": round(tx_per_active_hour, 6),
        "max_in_tx_1h": max_in_1h,
        "max_out_tx_1h": max_out_1h,
        "max_unique_in_1h": max_uniq_in_1h,
        "max_unique_out_1h": max_uniq_out_1h,
        "max_in_tx_24h": max_in_24h,
        "max_out_tx_24h": max_out_24h,
        "max_unique_in_24h": max_uniq_in_24h,
        "max_unique_out_24h": max_uniq_out_24h,
        "in_burst_concentration_1h": round(in_burst_1h, 6),
        "out_burst_concentration_1h": round(out_burst_1h, 6),
        "in_interarrival_cv": round(in_interarrival_cv, 6),
        "out_interarrival_cv": round(out_interarrival_cv, 6),
        "total_inflow_amount": (
            round(total_inflow_amount, 4) if not math.isnan(total_inflow_amount) else float("nan")
        ),
        "total_outflow_amount": (
            round(total_outflow_amount, 4) if not math.isnan(total_outflow_amount) else float("nan")
        ),
        "net_flow_amount": (
            round(net_flow_amount, 4) if not math.isnan(net_flow_amount) else float("nan")
        ),
        "avg_in_amount": (
            round(avg_in_amount, 4) if not math.isnan(avg_in_amount) else float("nan")
        ),
        "avg_out_amount": (
            round(avg_out_amount, 4) if not math.isnan(avg_out_amount) else float("nan")
        ),
        "in_amount_cv": round(in_amount_cv, 6),
        "out_amount_cv": round(out_amount_cv, 6),
        "round_amount_tx_ratio": round(round_amount_ratio, 6),
        "net_retention_ratio": round(net_retention_ratio, 6),
        "out_in_amount_symmetry": round(out_in_symmetry, 6),
        "rapid_pass_through_inflow_ratio": round(rapid_in_ratio, 6),
        "rapid_pass_through_outflow_ratio": round(rapid_out_ratio, 6),
        "rapid_pass_through_min_ratio": round(rapid_min_ratio, 6),
        "rapid_pass_through_tx_fraction": round(rapid_tx_fraction, 6),
        "rapid_forwarding_speed": round(rapid_forwarding_speed, 6),
        "median_forwarding_delay_seconds": (
            round(median_delay_sec, 3) if not math.isnan(median_delay_sec) else float("nan")
        ),
        # Log-scaled ML features.
        "log1p_in_tx_count": round(float(math.log1p(in_tx_count)), 6),
        "log1p_out_tx_count": round(float(math.log1p(out_tx_count)), 6),
        "log1p_total_tx_count": round(float(math.log1p(total_tx_count)), 6),
        "log1p_unique_in_counterparties": round(float(math.log1p(unique_in)), 6),
        "log1p_unique_out_counterparties": round(float(math.log1p(unique_out)), 6),
        "log1p_unique_total_counterparties": round(float(math.log1p(unique_total)), 6),
        "log1p_max_in_tx_1h": round(float(math.log1p(max_in_1h)), 6),
        "log1p_max_out_tx_1h": round(float(math.log1p(max_out_1h)), 6),
        "log1p_max_unique_in_1h": round(float(math.log1p(max_uniq_in_1h)), 6),
        "log1p_max_unique_out_1h": round(float(math.log1p(max_uniq_out_1h)), 6),
        "log1p_max_in_tx_24h": round(float(math.log1p(max_in_24h)), 6),
        "log1p_max_out_tx_24h": round(float(math.log1p(max_out_24h)), 6),
    }
    return row


def extract_account_features(
    transactions: pd.DataFrame | Sequence[Mapping[str, Any]] | None,
    *,
    fx_rates: Mapping[str, float] | None = None,
    config: FeatureConfig | None = None,
    accounts: Sequence[str] | None = None,
    audit_logger: Any | None = None,
) -> pd.DataFrame:
    """Build deterministic account-level feature table from canonical transactions.

    Any ground-truth label columns or untrusted text columns (e.g., ``description``/
    ``memo``) in ``transactions`` are stripped prior to feature construction and
    verified absent via ``assert_no_label_leakage`` and
    ``assert_no_untrusted_text_in_features``.
    """
    cfg = config or FeatureConfig()

    # Scan any untrusted text fields purely for security telemetry/audit logging;
    # they are stripped in normalize_transactions and never influence feature values.
    if audit_logger is not None and transactions is not None:
        raw_df = (
            transactions if isinstance(transactions, pd.DataFrame) else pd.DataFrame(list(transactions))
        )
        if not raw_df.empty:
            text_cols = [c for c in raw_df.columns if str(c).strip().lower() in UNTRUSTED_TEXT_COLUMNS]
            for col in text_cols:
                for val in raw_df[col].dropna().tolist()[:500]:
                    inspect_and_sanitize_text(
                        val, audit_logger=audit_logger, field_name=str(col)
                    )

    norm_df, ccy_res = normalize_transactions(
        transactions,
        fx_rates=fx_rates,
        base_currency=cfg.base_currency,
        on_mixed_currency=cfg.on_mixed_currency,
    )

    all_cols = list(
        dict.fromkeys(list(DESCRIPTIVE_FEATURE_COLUMNS) + list(MODEL_FEATURE_COLUMNS))
    )

    if norm_df.empty and not accounts:
        empty_df = pd.DataFrame(columns=all_cols)
        assert_no_label_leakage(empty_df, context="extract_account_features")
        return empty_df

    tx_accounts = set(norm_df["source_account"].tolist()) | set(
        norm_df["destination_account"].tolist()
    )
    if accounts is not None:
        ordered_accounts = sorted(tx_accounts | {str(a).strip() for a in accounts if str(a).strip()})
    else:
        ordered_accounts = sorted(tx_accounts)

    if not ordered_accounts:
        empty_df = pd.DataFrame(columns=all_cols)
        assert_no_label_leakage(empty_df, context="extract_account_features")
        return empty_df

    in_groups = {acc: grp for acc, grp in norm_df.groupby("destination_account", sort=False)}
    out_groups = {acc: grp for acc, grp in norm_df.groupby("source_account", sort=False)}
    empty_slice = norm_df.iloc[0:0]

    rows = [
        _compute_account_row(
            acc,
            in_groups.get(acc, empty_slice),
            out_groups.get(acc, empty_slice),
            currency_resolution=ccy_res,
            cfg=cfg,
        )
        for acc in ordered_accounts
    ]
    feature_df = pd.DataFrame(rows, columns=all_cols)
    assert_no_label_leakage(feature_df, context="extract_account_features")
    assert_no_untrusted_text_in_features(feature_df, context="extract_account_features")
    return feature_df


def build_feature_table(
    transactions: pd.DataFrame | Sequence[Mapping[str, Any]] | None,
    *,
    fx_rates: Mapping[str, float] | None = None,
    config: FeatureConfig | None = None,
    accounts: Sequence[str] | None = None,
) -> pd.DataFrame:
    """Alias for ``extract_account_features`` matching roadmap contract naming."""
    return extract_account_features(
        transactions,
        fx_rates=fx_rates,
        config=config,
        accounts=accounts,
    )


def select_model_features(feature_df: pd.DataFrame) -> pd.DataFrame:
    """Return strictly numeric, finite, leakage-verified ML matrix ``X``."""
    assert_no_label_leakage(feature_df, context="select_model_features")
    assert_no_untrusted_text_in_features(feature_df, context="select_model_features")
    if feature_df.empty:
        return pd.DataFrame(columns=list(MODEL_FEATURE_COLUMNS), dtype=np.float64)

    missing = [col for col in MODEL_FEATURE_COLUMNS if col not in feature_df.columns]
    if missing:
        raise KeyError(f"Feature table missing required ML columns: {missing}")

    x = feature_df[list(MODEL_FEATURE_COLUMNS)].astype(np.float64).copy()
    x = x.replace([np.inf, -np.inf], np.nan).fillna(0.0)
    assert_no_label_leakage(x, context="model_feature_matrix")
    assert_no_untrusted_text_in_features(x, context="model_feature_matrix")
    return x

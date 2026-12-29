"""Deterministic synthetic benchmark & Minimum Test Matrix fixtures (Member 3).

Explicitly labeled synthetic data for:
1. Unit/scenario validation against every item in the FraudNet AI Minimum Test Matrix
   (fan-in, fan-out, layering, chronological cycle, non-chronological cycle control,
   rapid forwarding, legitimate high-volume merchant, legitimate payroll aggregator,
   empty dataset, bad CSV).
2. Time-aware train/test benchmark (disjoint T_train and T_test windows and accounts)
   with explicit separation of account-level ground-truth labels from transaction inputs.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import random
from typing import Any

import pandas as pd


@dataclass(frozen=True)
class ScenarioFixture:
    """One self-contained deterministic scenario fixture for test & evaluation."""

    name: str
    transactions: pd.DataFrame
    evidence: list[dict[str, Any]]
    account_labels: pd.DataFrame
    expected_flagged_accounts: tuple[str, ...]
    expected_clean_accounts: tuple[str, ...]
    description: str


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _tx_row(
    tx_id: str,
    ts: datetime,
    src: str,
    dst: str,
    amount: float,
    currency: str = "USD",
    dataset_source: str = "synthetic_m3_benchmark",
) -> dict[str, Any]:
    return {
        "transaction_id": tx_id,
        "timestamp": _iso(ts),
        "source_account": src,
        "destination_account": dst,
        "amount": round(float(amount), 2),
        "currency": currency,
        "dataset_source": dataset_source,
    }


def _labels_df(rows: list[tuple[str, int, str]]) -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "account_id": acc,
                "account_label": int(lbl),
                "scenario_tag": tag,
                "label_level": "account",
            }
            for acc, lbl, tag in rows
        ]
    )


def build_minimum_matrix_fixtures() -> dict[str, ScenarioFixture]:
    """Construct deterministic fixtures matching the PDF Minimum Test Matrix."""
    t0 = datetime(2026, 12, 20, 9, 0, 0, tzinfo=timezone.utc)
    fixtures: dict[str, ScenarioFixture] = {}

    # 1. Fan-in (smurfing / aggregation into mule within short window + forward)
    fanin_rows = [
        _tx_row(f"FI_TX_{i}", t0 + timedelta(minutes=4 * i), f"BANK1:SMURF_{i}", "BANK1:MULE_FANIN", 950.0)
        for i in range(1, 7)
    ]
    fanin_rows.append(
        _tx_row("FI_TX_FWD", t0 + timedelta(minutes=35), "BANK1:MULE_FANIN", "BANK2:CASHOUT_1", 5450.0)
    )
    fanin_ev = [
        {
            "pattern_type": "fan_in",
            "involved_account_ids": ["BANK1:MULE_FANIN"],
            "time_window": {"start": _iso(t0), "end": _iso(t0 + timedelta(minutes=30)), "duration_seconds": 1800},
            "supporting_transaction_ids": [f"FI_TX_{i}" for i in range(1, 7)],
            "short_explanation": "6 distinct senders transferred to BANK1:MULE_FANIN within 24 minutes.",
            "severity": 0.85,
        },
        {
            "pattern_type": "rapid_forwarding",
            "involved_account_ids": ["BANK1:MULE_FANIN"],
            "time_window": {"start": _iso(t0), "end": _iso(t0 + timedelta(minutes=35)), "duration_seconds": 2100},
            "supporting_transaction_ids": [f"FI_TX_{i}" for i in range(1, 7)] + ["FI_TX_FWD"],
            "short_explanation": "95.6% of incoming fan-in funds forwarded within 15-35 minutes.",
            "severity": 0.82,
        },
    ]
    fixtures["fan_in"] = ScenarioFixture(
        name="fan_in",
        transactions=pd.DataFrame(fanin_rows),
        evidence=fanin_ev,
        account_labels=_labels_df(
            [("BANK1:MULE_FANIN", 1, "fan_in")]
            + [(f"BANK1:SMURF_{i}", 0, "fan_in_sender") for i in range(1, 7)]
            + [("BANK2:CASHOUT_1", 0, "fan_in_sink")]
        ),
        expected_flagged_accounts=("BANK1:MULE_FANIN",),
        expected_clean_accounts=(),
        description="6 distinct accounts send to 1 mule within 24m and mule rapidly forwards 95.6%.",
    )

    # 2. Fan-out (1 distributor rapidly disperses funds to 7 distinct recipients)
    fanout_rows = [
        _tx_row("FO_TX_FUND", t0, "BANK1:UPSTREAM_0", "BANK1:DIST_FANOUT", 14000.0),
    ] + [
        _tx_row(
            f"FO_TX_{i}",
            t0 + timedelta(minutes=5 + 3 * i),
            "BANK1:DIST_FANOUT",
            f"BANK2:RECIP_{i}",
            1900.0 + 30.0 * i,
        )
        for i in range(1, 8)
    ]
    fanout_ev = [
        {
            "pattern_type": "fan_out",
            "involved_account_ids": ["BANK1:DIST_FANOUT"],
            "time_window": {"start": _iso(t0 + timedelta(minutes=5)), "end": _iso(t0 + timedelta(minutes=26))},
            "supporting_transaction_ids": [f"FO_TX_{i}" for i in range(1, 8)],
            "short_explanation": "BANK1:DIST_FANOUT dispersed funds to 7 distinct recipients in 21 minutes.",
            "severity": 0.84,
        },
        {
            "pattern_type": "rapid_forwarding",
            "involved_account_ids": ["BANK1:DIST_FANOUT"],
            "time_window": {"start": _iso(t0), "end": _iso(t0 + timedelta(minutes=26))},
            "supporting_transaction_ids": ["FO_TX_FUND"] + [f"FO_TX_{i}" for i in range(1, 8)],
            "short_explanation": "Incoming 14,000 USD dispersed within 26 minutes.",
            "severity": 0.78,
        },
    ]
    fixtures["fan_out"] = ScenarioFixture(
        name="fan_out",
        transactions=pd.DataFrame(fanout_rows),
        evidence=fanout_ev,
        account_labels=_labels_df(
            [("BANK1:DIST_FANOUT", 1, "fan_out")]
            + [("BANK1:UPSTREAM_0", 0, "upstream")]
            + [(f"BANK2:RECIP_{i}", 0, "fan_out_recip") for i in range(1, 8)]
        ),
        expected_flagged_accounts=("BANK1:DIST_FANOUT",),
        expected_clean_accounts=(),
        description="1 account rapidly splits incoming lump sum to 7 distinct recipients in 21m.",
    )

    # 3. Layering (time-ordered multi-hop chain with amount continuity)
    layer_rows = [
        _tx_row("LY_1", t0, "BANK1:LAYER_A", "BANK1:LAYER_B", 10000.0),
        _tx_row("LY_2", t0 + timedelta(minutes=12), "BANK1:LAYER_B", "BANK2:LAYER_C", 9800.0),
        _tx_row("LY_3", t0 + timedelta(minutes=25), "BANK2:LAYER_C", "BANK3:LAYER_D", 9600.0),
        _tx_row("LY_4", t0 + timedelta(minutes=40), "BANK3:LAYER_D", "BANK3:LAYER_E", 9400.0),
    ]
    layer_ev = [
        {
            "pattern_type": "layering",
            "involved_account_ids": [
                "BANK1:LAYER_A",
                "BANK1:LAYER_B",
                "BANK2:LAYER_C",
                "BANK3:LAYER_D",
                "BANK3:LAYER_E",
            ],
            "time_window": {"start": _iso(t0), "end": _iso(t0 + timedelta(minutes=40))},
            "supporting_transaction_ids": ["LY_1", "LY_2", "LY_3", "LY_4"],
            "short_explanation": "4-hop time-ordered chain A->B->C->D->E over 40m with 94% amount retention.",
            "severity": 0.90,
        }
    ]
    fixtures["layering"] = ScenarioFixture(
        name="layering",
        transactions=pd.DataFrame(layer_rows),
        evidence=layer_ev,
        account_labels=_labels_df(
            [(acc, 1, "layering") for acc in ["BANK1:LAYER_A", "BANK1:LAYER_B", "BANK2:LAYER_C", "BANK3:LAYER_D", "BANK3:LAYER_E"]]
        ),
        expected_flagged_accounts=(
            "BANK1:LAYER_A",
            "BANK1:LAYER_B",
            "BANK2:LAYER_C",
            "BANK3:LAYER_D",
            "BANK3:LAYER_E",
        ),
        expected_clean_accounts=(),
        description="Time-ordered 4-hop layering chain with plausible amount continuity.",
    )

    # 4. Chronological Cycle (A -> B -> C -> A within bounded window)
    cyc_rows = [
        _tx_row("CY_1", t0, "BANK1:CYC_A", "BANK1:CYC_B", 8000.0),
        _tx_row("CY_2", t0 + timedelta(minutes=18), "BANK1:CYC_B", "BANK2:CYC_C", 7850.0),
        _tx_row("CY_3", t0 + timedelta(minutes=36), "BANK2:CYC_C", "BANK1:CYC_A", 7700.0),
    ]
    cyc_ev = [
        {
            "pattern_type": "cycle",
            "involved_account_ids": ["BANK1:CYC_A", "BANK1:CYC_B", "BANK2:CYC_C"],
            "time_window": {"start": _iso(t0), "end": _iso(t0 + timedelta(minutes=36))},
            "supporting_transaction_ids": ["CY_1", "CY_2", "CY_3"],
            "short_explanation": "Chronological 3-hop cycle CYC_A -> CYC_B -> CYC_C -> CYC_A within 36m.",
            "severity": 0.92,
        }
    ]
    fixtures["cycle"] = ScenarioFixture(
        name="cycle",
        transactions=pd.DataFrame(cyc_rows),
        evidence=cyc_ev,
        account_labels=_labels_df(
            [("BANK1:CYC_A", 1, "cycle"), ("BANK1:CYC_B", 1, "cycle"), ("BANK2:CYC_C", 1, "cycle")]
        ),
        expected_flagged_accounts=("BANK1:CYC_A", "BANK1:CYC_B", "BANK2:CYC_C"),
        expected_clean_accounts=(),
        description="Bounded chronological cycle A->B->C->A inside 1 hour window.",
    )

    # 4b. Non-chronological cycle control (timestamps violate chronology -> no cycle evidence, stays LOW)
    non_chron_rows = [
        _tx_row("NC_1", t0 + timedelta(minutes=40), "BANK1:NC_A", "BANK1:NC_B", 8000.0),
        _tx_row("NC_2", t0 + timedelta(minutes=20), "BANK1:NC_B", "BANK2:NC_C", 7850.0),
        _tx_row("NC_3", t0, "BANK2:NC_C", "BANK1:NC_A", 7700.0),
    ]
    fixtures["non_chronological_cycle_control"] = ScenarioFixture(
        name="non_chronological_cycle_control",
        transactions=pd.DataFrame(non_chron_rows),
        evidence=[],
        account_labels=_labels_df(
            [("BANK1:NC_A", 0, "non_chron_cycle"), ("BANK1:NC_B", 0, "non_chron_cycle"), ("BANK2:NC_C", 0, "non_chron_cycle")]
        ),
        expected_flagged_accounts=(),
        expected_clean_accounts=("BANK1:NC_A", "BANK1:NC_B", "BANK2:NC_C"),
        description="Reverse-order timestamps A->B->C->A violate chronology; no cycle claim or rapid pass-through.",
    )

    # 5. Rapid forwarding (single mule receives & forwards major share within 10m)
    rf_rows = [
        _tx_row("RF_IN", t0, "BANK1:RF_SRC", "BANK1:RF_MULE", 6000.0),
        _tx_row("RF_OUT", t0 + timedelta(minutes=10), "BANK1:RF_MULE", "BANK2:RF_DST", 5750.0),
    ]
    rf_ev = [
        {
            "pattern_type": "rapid_forwarding",
            "involved_account_ids": ["BANK1:RF_MULE"],
            "time_window": {"start": _iso(t0), "end": _iso(t0 + timedelta(minutes=10))},
            "supporting_transaction_ids": ["RF_IN", "RF_OUT"],
            "short_explanation": "Forwarded 95.8% (5,750/6,000 USD) within 10 minutes of receipt.",
            "severity": 0.85,
        }
    ]
    fixtures["rapid_forwarding"] = ScenarioFixture(
        name="rapid_forwarding",
        transactions=pd.DataFrame(rf_rows),
        evidence=rf_ev,
        account_labels=_labels_df(
            [("BANK1:RF_MULE", 1, "rapid_forwarding"), ("BANK1:RF_SRC", 0, "src"), ("BANK2:RF_DST", 0, "dst")]
        ),
        expected_flagged_accounts=("BANK1:RF_MULE",),
        expected_clean_accounts=("BANK1:RF_SRC", "BANK2:RF_DST"),
        description="Account receives 6,000 USD and forwards 95.8% within 10 minutes.",
    )

    # 6. Hard Negative 1: Legitimate High-Volume Steady Merchant (even under noisy degree-only fan_in!)
    merch_rows = [
        _tx_row(
            f"MERCH_IN_{i}",
            t0 + timedelta(hours=1.5 * i),
            f"BANK1:CUST_{i}",
            "BANK1:MERCHANT_COFFEE",
            18.50 + (i % 7) * 4.25,
        )
        for i in range(1, 37)
    ]
    # Single end-of-period supplier settlement (low pass-through ratio, spread > 48h)
    merch_rows.append(
        _tx_row("MERCH_SUPP", t0 + timedelta(hours=55), "BANK1:MERCHANT_COFFEE", "BANK2:ROASTER_SUPP", 320.0)
    )
    # Intentionally inject a noisy degree-only fan_in evidence item to test false-positive mitigation!
    noisy_merch_ev = [
        {
            "pattern_type": "fan_in",
            "involved_account_ids": ["BANK1:MERCHANT_COFFEE"],
            "time_window": {"start": _iso(t0), "end": _iso(t0 + timedelta(hours=54))},
            "supporting_transaction_ids": [f"MERCH_IN_{i}" for i in range(1, 37)],
            "short_explanation": "Noisy degree-only fan-in across 36 customers over 54 hours.",
            "severity": 0.62,
        }
    ]
    fixtures["legitimate_high_volume_merchant"] = ScenarioFixture(
        name="legitimate_high_volume_merchant",
        transactions=pd.DataFrame(merch_rows),
        evidence=noisy_merch_ev,
        account_labels=_labels_df(
            [("BANK1:MERCHANT_COFFEE", 0, "legit_merchant")]
            + [(f"BANK1:CUST_{i}", 0, "cust") for i in range(1, 37)]
            + [("BANK2:ROASTER_SUPP", 0, "supplier")]
        ),
        expected_flagged_accounts=(),
        expected_clean_accounts=("BANK1:MERCHANT_COFFEE",),
        description="Legitimate merchant with 36 customers over 54h and noisy fan-in signal; must remain LOW.",
    )

    # 7. Hard Negative 2: Legitimate Payroll Aggregator (1 funding source -> 14 uniform payouts)
    pay_rows = [
        _tx_row("PAY_FUND", t0, "BANK1:CORP_TREASURY", "BANK1:PAYROLL_ACCT", 35000.0)
    ] + [
        _tx_row(
            f"PAY_EMP_{i}",
            t0 + timedelta(minutes=15 * i),
            "BANK1:PAYROLL_ACCT",
            f"BANK2:EMP_{i}",
            2500.0,
        )
        for i in range(1, 15)
    ]
    noisy_pay_ev = [
        {
            "pattern_type": "fan_out",
            "involved_account_ids": ["BANK1:PAYROLL_ACCT"],
            "time_window": {"start": _iso(t0 + timedelta(minutes=15)), "end": _iso(t0 + timedelta(minutes=210))},
            "supporting_transaction_ids": [f"PAY_EMP_{i}" for i in range(1, 15)],
            "short_explanation": "Noisy degree-only fan-out across 14 uniform payroll transfers.",
            "severity": 0.62,
        }
    ]
    fixtures["legitimate_payroll_aggregator"] = ScenarioFixture(
        name="legitimate_payroll_aggregator",
        transactions=pd.DataFrame(pay_rows),
        evidence=noisy_pay_ev,
        account_labels=_labels_df(
            [("BANK1:PAYROLL_ACCT", 0, "legit_payroll"), ("BANK1:CORP_TREASURY", 0, "treasury")]
            + [(f"BANK2:EMP_{i}", 0, "employee") for i in range(1, 15)]
        ),
        expected_flagged_accounts=(),
        expected_clean_accounts=("BANK1:PAYROLL_ACCT",),
        description="Legitimate payroll aggregator sending 14 regular identical payouts; must remain LOW.",
    )

    return fixtures


def _simulate_window_cohort(
    *,
    prefix: str,
    start_dt: datetime,
    rng: random.Random,
    n_normal_accounts: int,
    n_merchants: int,
    n_payrolls: int,
    n_fan_in: int,
    n_fan_out: int,
    n_layering: int,
    n_cycles: int,
    n_rapid: int,
    inject_noisy_merchant_alerts: bool = True,
) -> tuple[pd.DataFrame, list[dict[str, Any]], pd.DataFrame]:
    """Generate an isolated, class-imbalanced synthetic cohort within a 72h window."""
    txs: list[dict[str, Any]] = []
    evidence: list[dict[str, Any]] = []
    acct_labels: dict[str, tuple[int, str]] = {}
    tx_counter = 0

    def next_tx_id() -> str:
        nonlocal tx_counter
        tx_counter += 1
        return f"{prefix}_TX_{tx_counter:05d}"

    normal_ids = [f"BANK1:{prefix}_NORM_{i:03d}" for i in range(n_normal_accounts)]
    for acc in normal_ids:
        acct_labels[acc] = (0, "normal_p2p")

    # Background ordinary P2P / retail transfers across 72h
    for _ in range(n_normal_accounts * 4):
        s, d = rng.sample(normal_ids, 2)
        ts = start_dt + timedelta(minutes=rng.randint(0, 70 * 60))
        amt = round(rng.uniform(15.0, 650.0), 2)
        txs.append(_tx_row(next_tx_id(), ts, s, d, amt))

    # Hard Negative 1: High-volume steady merchants
    for m in range(n_merchants):
        m_id = f"BANK1:{prefix}_MERCH_{m:02d}"
        acct_labels[m_id] = (0, "legit_high_volume_merchant")
        n_cust = rng.randint(18, 36)
        cust_ids = rng.sample(normal_ids, min(n_cust, len(normal_ids)))
        m_tx_ids: list[str] = []
        for idx, c_id in enumerate(cust_ids):
            # Spread steadily across 65 hours
            ts = start_dt + timedelta(minutes=int((idx + 0.3) * (65 * 60 / len(cust_ids))) + rng.randint(0, 30))
            tid = next_tx_id()
            m_tx_ids.append(tid)
            txs.append(_tx_row(tid, ts, c_id, m_id, rng.uniform(12.0, 140.0)))
        # Occasional slow supplier payout (low pass-through)
        supp_id = f"BANK2:{prefix}_SUPP_{m:02d}"
        acct_labels[supp_id] = (0, "merchant_supplier")
        txs.append(_tx_row(next_tx_id(), start_dt + timedelta(hours=68), m_id, supp_id, rng.uniform(180.0, 500.0)))

        # Stress test: simulate noisy degree-only fan_in emission on half of merchants
        if inject_noisy_merchant_alerts and (m % 2 == 0):
            evidence.append(
                {
                    "pattern_type": "fan_in",
                    "involved_account_ids": [m_id],
                    "time_window": {"start": _iso(start_dt), "end": _iso(start_dt + timedelta(hours=66))},
                    "supporting_transaction_ids": m_tx_ids[:15],
                    "short_explanation": f"High total incoming degree ({len(cust_ids)} counterparties over 65h).",
                    "severity": 0.62,
                }
            )

    # Hard Negative 2: Regular payroll aggregators
    for p in range(n_payrolls):
        p_id = f"BANK1:{prefix}_PAYROLL_{p:02d}"
        tres_id = f"BANK1:{prefix}_TREASURY_{p:02d}"
        acct_labels[p_id] = (0, "legit_payroll_aggregator")
        acct_labels[tres_id] = (0, "treasury")
        base_ts = start_dt + timedelta(hours=rng.randint(4, 30))
        n_emp = rng.randint(10, 16)
        salary = round(rng.uniform(1800.0, 3200.0), 2)
        txs.append(_tx_row(next_tx_id(), base_ts, tres_id, p_id, salary * n_emp))
        p_tx_ids: list[str] = []
        for e in range(n_emp):
            emp_id = f"BANK2:{prefix}_EMP_{p:02d}_{e:02d}"
            acct_labels[emp_id] = (0, "employee")
            tid = next_tx_id()
            p_tx_ids.append(tid)
            txs.append(_tx_row(tid, base_ts + timedelta(minutes=15 * (e + 1)), p_id, emp_id, salary))
        if inject_noisy_merchant_alerts and (p % 2 == 0):
            evidence.append(
                {
                    "pattern_type": "fan_out",
                    "involved_account_ids": [p_id],
                    "time_window": {"start": _iso(base_ts), "end": _iso(base_ts + timedelta(minutes=15 * n_emp))},
                    "supporting_transaction_ids": p_tx_ids,
                    "short_explanation": f"Uniform scheduled disbursement to {n_emp} recipients.",
                    "severity": 0.60,
                }
            )

    # Positive 1: Fan-in smurfing mules + rapid cashout
    for i in range(n_fan_in):
        mule_id = f"BANK2:{prefix}_FI_MULE_{i:02d}"
        cashout_id = f"BANK3:{prefix}_FI_CASHOUT_{i:02d}"
        acct_labels[mule_id] = (1, "fan_in_mule")
        acct_labels[cashout_id] = (0, "cashout_endpoint")
        base_ts = start_dt + timedelta(hours=rng.randint(2, 58))
        n_senders = rng.randint(5, 8)
        in_ids: list[str] = []
        total_amt = 0.0
        for j in range(n_senders):
            snd_id = f"BANK1:{prefix}_FI_SND_{i:02d}_{j:02d}"
            acct_labels[snd_id] = (0, "smurf_sender")
            amt = round(rng.uniform(750.0, 1450.0), 2)
            total_amt += amt
            tid = next_tx_id()
            in_ids.append(tid)
            txs.append(_tx_row(tid, base_ts + timedelta(minutes=3 * j + rng.randint(0, 2)), snd_id, mule_id, amt))
        fwd_tid = next_tx_id()
        fwd_amt = round(total_amt * rng.uniform(0.88, 0.96), 2)
        txs.append(_tx_row(fwd_tid, base_ts + timedelta(minutes=3 * n_senders + rng.randint(5, 18)), mule_id, cashout_id, fwd_amt))

        evidence.append(
            {
                "pattern_type": "fan_in",
                "involved_account_ids": [mule_id],
                "time_window": {"start": _iso(base_ts), "end": _iso(base_ts + timedelta(minutes=3 * n_senders))},
                "supporting_transaction_ids": in_ids,
                "short_explanation": f"{n_senders} distinct accounts sent funds to {mule_id} in <30m.",
                "severity": 0.85,
            }
        )
        evidence.append(
            {
                "pattern_type": "rapid_forwarding",
                "involved_account_ids": [mule_id],
                "time_window": {"start": _iso(base_ts), "end": _iso(base_ts + timedelta(minutes=3 * n_senders + 18))},
                "supporting_transaction_ids": in_ids + [fwd_tid],
                "short_explanation": f"Forwarded {fwd_amt:.0f} USD within minutes of fan-in receipt.",
                "severity": 0.82,
            }
        )

    # Positive 2: Fan-out rapid dispersion
    for i in range(n_fan_out):
        dist_id = f"BANK2:{prefix}_FO_DIST_{i:02d}"
        src_id = f"BANK1:{prefix}_FO_SRC_{i:02d}"
        acct_labels[dist_id] = (1, "fan_out_distributor")
        acct_labels[src_id] = (0, "upstream_source")
        base_ts = start_dt + timedelta(hours=rng.randint(3, 55))
        n_rec = rng.randint(6, 8)
        lump = round(rng.uniform(10000.0, 16000.0), 2)
        in_tid = next_tx_id()
        txs.append(_tx_row(in_tid, base_ts, src_id, dist_id, lump))
        out_ids: list[str] = []
        each_share = (lump * 0.94) / n_rec
        for j in range(n_rec):
            rec_id = f"BANK3:{prefix}_FO_REC_{i:02d}_{j:02d}"
            acct_labels[rec_id] = (0, "dispersion_recipient")
            tid = next_tx_id()
            out_ids.append(tid)
            txs.append(
                _tx_row(
                    tid,
                    base_ts + timedelta(minutes=4 + 3 * j),
                    dist_id,
                    rec_id,
                    round(each_share * rng.uniform(0.85, 1.15), 2),
                )
            )
        evidence.append(
            {
                "pattern_type": "fan_out",
                "involved_account_ids": [dist_id],
                "time_window": {"start": _iso(base_ts), "end": _iso(base_ts + timedelta(minutes=4 + 3 * n_rec))},
                "supporting_transaction_ids": out_ids,
                "short_explanation": f"Rapid dispersion to {n_rec} recipients within 30m.",
                "severity": 0.84,
            }
        )

    # Positive 3: Bounded Layering chains (4 hops -> 5 accounts)
    for i in range(n_layering):
        base_ts = start_dt + timedelta(hours=rng.randint(2, 56))
        hops = [f"BANK{(h % 3) + 1}:{prefix}_LY_{i:02d}_{h}" for h in range(5)]
        for h_acc in hops:
            acct_labels[h_acc] = (1, "layering_chain")
        amt = round(rng.uniform(7000.0, 14000.0), 2)
        hop_txs: list[str] = []
        curr_ts = base_ts
        for h in range(4):
            curr_ts = curr_ts + timedelta(minutes=rng.randint(8, 22))
            tid = next_tx_id()
            hop_txs.append(tid)
            txs.append(_tx_row(tid, curr_ts, hops[h], hops[h + 1], amt))
            amt = round(amt * rng.uniform(0.95, 0.99), 2)
        evidence.append(
            {
                "pattern_type": "layering",
                "involved_account_ids": hops,
                "time_window": {"start": _iso(base_ts), "end": _iso(curr_ts)},
                "supporting_transaction_ids": hop_txs,
                "short_explanation": f"4-hop time-ordered layering chain across {len(hops)} accounts.",
                "severity": 0.89,
            }
        )

    # Positive 4: Bounded Chronological Cycles (3 accounts)
    for i in range(n_cycles):
        base_ts = start_dt + timedelta(hours=rng.randint(2, 56))
        nodes = [f"BANK{(h % 3) + 1}:{prefix}_CYC_{i:02d}_{h}" for h in range(3)]
        for acc in nodes:
            acct_labels[acc] = (1, "chronological_cycle")
        amt = round(rng.uniform(5000.0, 11000.0), 2)
        cyc_txs: list[str] = []
        t1 = base_ts
        t2 = base_ts + timedelta(minutes=rng.randint(10, 20))
        t3 = t2 + timedelta(minutes=rng.randint(10, 20))
        for src, dst, ts_val, factor in [
            (nodes[0], nodes[1], t1, 1.0),
            (nodes[1], nodes[2], t2, 0.97),
            (nodes[2], nodes[0], t3, 0.94),
        ]:
            tid = next_tx_id()
            cyc_txs.append(tid)
            txs.append(_tx_row(tid, ts_val, src, dst, round(amt * factor, 2)))
        evidence.append(
            {
                "pattern_type": "cycle",
                "involved_account_ids": nodes,
                "time_window": {"start": _iso(t1), "end": _iso(t3)},
                "supporting_transaction_ids": cyc_txs,
                "short_explanation": "Chronological 3-hop circular flow returning 94% of funds to origin.",
                "severity": 0.92,
            }
        )

    # Positive 5: Rapid forwarding pairs
    for i in range(n_rapid):
        base_ts = start_dt + timedelta(hours=rng.randint(1, 60))
        src_id = f"BANK1:{prefix}_RF_SRC_{i:02d}"
        mule_id = f"BANK2:{prefix}_RF_MULE_{i:02d}"
        dst_id = f"BANK3:{prefix}_RF_DST_{i:02d}"
        acct_labels[src_id] = (0, "rf_source")
        acct_labels[mule_id] = (1, "rapid_forwarding_mule")
        acct_labels[dst_id] = (0, "rf_sink")
        amt = round(rng.uniform(4000.0, 9500.0), 2)
        tid_in = next_tx_id()
        tid_out = next_tx_id()
        txs.append(_tx_row(tid_in, base_ts, src_id, mule_id, amt))
        txs.append(_tx_row(tid_out, base_ts + timedelta(minutes=rng.randint(5, 18)), mule_id, dst_id, round(amt * 0.95, 2)))
        evidence.append(
            {
                "pattern_type": "rapid_forwarding",
                "involved_account_ids": [mule_id],
                "time_window": {"start": _iso(base_ts), "end": _iso(base_ts + timedelta(minutes=18))},
                "supporting_transaction_ids": [tid_in, tid_out],
                "short_explanation": "Received funds and forwarded 95% within <20 minutes.",
                "severity": 0.85,
            }
        )

    tx_df = pd.DataFrame(txs).sort_values(["timestamp", "transaction_id"]).reset_index(drop=True)
    label_rows = [(acc, lbl, tag) for acc, (lbl, tag) in sorted(acct_labels.items())]
    return tx_df, evidence, _labels_df(label_rows)


def generate_time_split_synthetic_benchmark(
    seed: int = 42,
) -> dict[str, Any]:
    """Generate disjoint chronological T_train (Days 1-3) and T_test (Days 4-6) datasets."""
    rng = random.Random(seed)
    t_train_start = datetime(2026, 12, 1, 0, 0, 0, tzinfo=timezone.utc)
    t_test_start = datetime(2026, 12, 4, 0, 0, 0, tzinfo=timezone.utc)

    train_tx, train_ev, train_labels = _simulate_window_cohort(
        prefix="TR",
        start_dt=t_train_start,
        rng=rng,
        n_normal_accounts=90,
        n_merchants=6,
        n_payrolls=4,
        n_fan_in=2,
        n_fan_out=2,
        n_layering=1,
        n_cycles=1,
        n_rapid=2,
        inject_noisy_merchant_alerts=True,
    )

    test_tx, test_ev, test_labels = _simulate_window_cohort(
        prefix="TE",
        start_dt=t_test_start,
        rng=rng,
        n_normal_accounts=120,
        n_merchants=6,
        n_payrolls=4,
        n_fan_in=3,
        n_fan_out=3,
        n_layering=2,
        n_cycles=2,
        n_rapid=3,
        inject_noisy_merchant_alerts=True,
    )

    return {
        "benchmark_type": "synthetic_time_aware_split",
        "seed": seed,
        "split_timestamp_utc": _iso(t_test_start),
        "train": {
            "transactions": train_tx,
            "evidence": train_ev,
            "account_labels": train_labels,
        },
        "test": {
            "transactions": test_tx,
            "evidence": test_ev,
            "account_labels": test_labels,
        },
    }

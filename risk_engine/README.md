# FraudNet AI — Risk Engine

Bounded, explainable account risk scoring engine combining M2 graph pattern evidence, temporal/pass-through behavioral features, merchant/payroll false-positive mitigation, and optional Isolation Forest anomaly scores.

## Folder Structure

```text
risk_engine/
├── __init__.py    # Public exports (score_accounts, RiskConfig, assign_risk_band, etc.)
├── cli.py         # JSON stdin/stdout runner used by pipeline.py and Node.js bridges
├── explainer.py   # Investigator narratives, contributing factors & payload builder
└── scorer.py      # Deterministic/hybrid scoring & hard-negative mitigation guards
```

## Scoring Model (`[0.0, 100.0]`)

Action bands (`assign_risk_band`):
- **`LOW`** (`[0.0, 40.0)`) — routine or mitigated profile
- **`MEDIUM`** (`[40.0, 70.0)`) — single structural pattern or suspicious corridor; review
- **`HIGH`** (`[70.0, 100.0]`) — multi-pattern corroboration; priority investigation

### Deterministic Baseline (`0–100`)

1. **Graph Pattern Evidence (`0–75` pts):** Weights in `RiskConfig` — `cycle` (`48`), `layering` (`45`), `fan_in` (`42`), `fan_out` (`40`), `rapid_forwarding` (`40`), scaled by effective severity with `0.55x` secondary pattern decay and a corroboration bonus (`+7` per extra distinct pattern, capped at `+14`).
2. **Behavioral Temporal & Flow Signals (`0–25` pts, 0 pts for raw degree):** Rapid FIFO pass-through, low net retention / flow symmetry, `1h` burst concentration, and bidirectional counterparty overlap.

### Hard-Negative Mitigation

- **Steady high-volume merchants** and **scheduled payroll/disbursement aggregators** have noisy degree-only `fan_in`/`fan_out` signals attenuated to `0.40x`, behavioral points halved, and explicit `mitigation_notes` recorded.

### Optional Guarded Hybrid ML (`0.80` Deterministic + `0.20` ML)

When a fitted `IsolationForestAnomalyModel` is supplied (`use_ml=True` and `>= 15` accounts), three invariants apply:
1. **Alert preservation:** ML cannot push a confirmed non-merchant alert (`deterministic_score >= 40.0`) below `40.0`.
2. **No ML-only `HIGH` alerts:** Accounts with `evidence_count == 0` and `deterministic_score < 20.0` are capped at `48.0`.
3. **Steady merchant cap:** Mitigated merchant/payroll profiles cannot be escalated above `34.0` (`LOW`) by ML volume outlier scores.

Every returned `account_risk` includes `matched_evidence`, `supporting_transaction_ids`, `contributing_factors`, `explanation`, `mitigation_notes`, `currency_context`, and `is_calibrated_probability: false`.

## Usage

```powershell
# Reads {"transactions": [...], "evidence": [...], "networks": [...], "use_ml": true}
python -m risk_engine.cli
```

Python interface:

```python
from risk_engine import build_detection_response_payload, score_accounts

account_risks = score_accounts(features_df, evidence, ml_model=ml_model)
payload = build_detection_response_payload(account_risks=account_risks, evidence=evidence, networks=networks)
```

## Testing & Docs

```powershell
python -m pytest tests/test_risk_scoring.py
```

Full methodology and exact formulas: [docs/methodology.md](../docs/methodology.md) and [docs/contracts_for_team.md](../docs/contracts_for_team.md).

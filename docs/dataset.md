# FraudNet AI — Canonical Dataset & Validation Rules

## License & Privacy
All files in `sample-data/` are **100% synthetic** datasets created for the FraudNet AI hackathon demo and tests. No real PII, customer names, or live banking records are included.

## Canonical Transaction Schema
| Field | Type / Rule | Notes |
|---|---|---|
| `transaction_id` | string, required, unique | Reject duplicate IDs. Repeated transfers between the same two accounts are kept when IDs differ. |
| `timestamp` | ISO 8601 string, required | Parsed consistently to UTC ISO string; sorted ascending before temporal analysis. |
| `source_account` | string, required | Canonical `bank_id:account_id` when bank identifiers exist. |
| `destination_account` | string, required | Canonical `bank_id:account_id` when bank identifiers exist. |
| `amount` | number, required, `> 0` | Reject null, empty, non-numeric, zero, or negative values. |
| `currency` | string, required | Normalized uppercase. Do not sum across different currencies without conversion. |
| `dataset_source` | string, optional | Defaults to `uploaded_csv` when omitted (aligned with Member 4 UI compatibility). |
| `label` | string, optional | Evaluation-only ground truth (`suspicious` / `normal`). **Never pass `label` into model features.** Do not mix transaction-level and account-level labels. |

## Validation Rules
- Strip UTF-8 BOM from CSV headers (`header.replace(/^\uFEFF/, '').trim()`).
- Missing any required column rejects the upload with HTTP `400` and `missing_columns`.
- Valid CSV headers with 0 data rows return HTTP `200` with `accepted_count: 0`, `rejected_count: 0`, and `rejected_rows: []`.
- Invalid rows are recorded in `rejected_rows` with `{ row, transaction_id, errors }` and skipped without crashing the server.

## Sample Fixtures (`sample-data/`)
- `sample_transactions.csv` — 25 valid synthetic rows covering:
  - Fan-in (`TXN_001`–`TXN_005` + parallel edge `TXN_025` into `BANK_A:ACC_HUB_IN`)
  - Fan-out (`TXN_006`–`TXN_010` from `BANK_A:ACC_HUB_OUT`)
  - Layering chain (`TXN_011`–`TXN_013`: `ACC_L1 -> ACC_L2 -> ACC_L3 -> ACC_L4`)
  - Chronological cycle (`TXN_014`–`TXN_016`: `ACC_C1 -> ACC_C2 -> ACC_C3 -> ACC_C1`)
  - Rapid forwarding (`TXN_017`–`TXN_018`: 96% forwarded in 4 minutes)
  - Legitimate high-volume merchant control (`TXN_019`–`TXN_024`, `label=normal`)
- `bad_transactions.csv` — 1 valid + 7 invalid rows (negative, zero, non-numeric amount, invalid timestamp, missing destination, duplicate ID, missing source).
- `empty_transactions.csv` — valid headers with 0 data rows.

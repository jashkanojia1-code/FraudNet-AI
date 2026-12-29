# FraudNet AI — Team Integration Contracts (Member 3 Reference)

This document defines the exact Python interfaces, input expectations, and JSON response schemas provided by **Member 3** so **Member 1 (FastAPI Backend)**, **Member 2 (Graph Engine)**, and **Member 4 (React UI)** can integrate without guesswork.

---

## 1. Canonical Input Schema (From Member 1)

`extract_account_features(transactions, *, fx_rates=None, config=None)` accepts a `pandas.DataFrame` or `list[dict]` containing:

| Field | Rule |
| :--- | :--- |
| `transaction_id` | `str`, unique (repeated transfers between same accounts preserved when IDs differ) |
| `timestamp` | ISO 8601 string or UTC `datetime` (parsed consistently in UTC, sorted chronologically) |
| `source_account` | `str` (or combined via `source_bank` into `bank_id:account_id`) |
| `destination_account` | `str` (or combined via `destination_bank` into `bank_id:account_id`) |
| `amount` | `float > 0` |
| `currency` | `str` (never summed across distinct currencies unless `fx_rates` is supplied) |
| `dataset_source` | `str` (optional, defaults to `"unspecified"`) |
| `label` | optional ground truth — automatically stripped before feature engineering |

---

## 2. Pattern Evidence Contract (From Member 2)

`score_accounts(features, evidence)` expects `evidence` as a `list[dict]` where each item matches the kickoff contract:

```json
{
  "pattern_type": "fan_in | fan_out | layering | cycle | rapid_forwarding",
  "involved_account_ids": ["BANK1:MULE_01"],
  "time_window": {
    "start": "2026-12-20T09:00:00Z",
    "end": "2026-12-20T09:30:00Z",
    "duration_seconds": 1800
  },
  "supporting_transaction_ids": ["TX_001", "TX_002"],
  "short_explanation": "6 distinct senders transferred within 24 minutes.",
  "severity": 0.85
}
```

- `severity` accepts `[0.0, 1.0]` floats, `[0, 100]` percentages, or `"low" | "medium" | "high" | "critical"`.
- Common `pattern_type` aliases (e.g., `"multi_hop_layering"`, `"bounded_cycle"`, `"rapid_movement"`) are normalized automatically.

---

## 3. Required Engine Call (`Member 1` Pipeline Wiring)

```python
from feature_engineering import extract_account_features
from risk_engine import build_detection_response_payload, score_accounts
from intelligence.ml_engine.anomaly_model import IsolationForestAnomalyModel

# 1. Extract strictly unlabeled account features
features_df = extract_account_features(transactions, fx_rates=fx_rates)

# 2. Optional ML model (safe if None or unfitted — never blocks deterministic scoring)
ml_model = IsolationForestAnomalyModel().fit(features_df)  # or pre-fitted baseline model

# 3. Required kickoff interface: score_accounts(features, evidence) -> list[account_risk]
account_risks = score_accounts(features_df, evidence, ml_model=ml_model)

# 4. Format exact POST /api/v1/detection/run response
response_payload = build_detection_response_payload(
    account_risks=account_risks,
    evidence=evidence,
    networks=networks_from_m2,
)
```

---

## 4. `account_risk` & API Response Schema (For Member 1 & Member 4 UI)

Each object in `account_risks` (and `response_payload["alerts"]` for accounts with `risk_score >= 40.0`) provides:

```json
{
  "account_id": "BANK1:MULE_FANIN",
  "risk_score": 82.02,
  "risk_band": "HIGH",
  "deterministic_score": 80.88,
  "anomaly_score": 86.6,
  "raw_anomaly_score": -0.101291,
  "scoring_mode": "hybrid",
  "is_calibrated_probability": false,
  "evidence_count": 2,
  "pattern_types": ["fan_in", "rapid_forwarding"],
  "supporting_transaction_ids": [
    "FI_TX_1",
    "FI_TX_2",
    "FI_TX_3",
    "FI_TX_4",
    "FI_TX_5",
    "FI_TX_6",
    "FI_TX_FWD"
  ],
  "matched_evidence": [ "...raw M2 evidence items preserved verbatim..." ],
  "contributing_factors": [
    {
      "factor": "graph_pattern_fan_in",
      "category": "graph_evidence",
      "contribution": 35.7,
      "detail": "1 fan in evidence item(s), effective severity=0.85."
    }
  ],
  "explanation": "Account BANK1:MULE_FANIN scored 82.0/100 (HIGH, mode=hybrid)...",
  "mitigation_notes": [],
  "currency_context": {
    "primary_currency": "USD",
    "distinct_currency_count": 1,
    "unconverted_multi_currency": false
  }
}
```

### Empty Dataset Behavior

When CSV has valid headers and 0 transaction rows, `score_accounts` returns `[]` and `build_detection_response_payload` returns:

```json
{
  "networks": [],
  "alerts": [],
  "summary": {
    "status": "empty_dataset",
    "total_accounts_scored": 0,
    "alert_count": 0,
    "alert_threshold": 40.0,
    "risk_band_counts": {"LOW": 0, "MEDIUM": 0, "HIGH": 0},
    "total_evidence_items": 0,
    "network_count": 0,
    "scoring_modes_used": [],
    "max_risk_score": 0.0,
    "security_posture": {
      "untrusted_descriptions_isolated": true,
      "ai_override_permitted": false,
      "is_calibrated_probability": false
    }
  }
}
```

---

## 5. Security, Integrity & Audit Wiring (For Members 1, 2, and 4)

```python
from security import (
    AuditLogger,
    EndpointAccessGuard,
    IntegrityManifest,
    SlidingWindowRateLimiter,
    validate_and_ingest_csv,
    validate_graph_limits,
    verify_upload_integrity,
)
from risk_engine import attach_ai_summary, build_detection_response_payload, score_accounts

audit = AuditLogger("audit_logs/audit.jsonl")
manifest = IntegrityManifest("audit_logs/manifest.json")
auth_guard = EndpointAccessGuard(valid_tokens=[os.environ["FRAUDNET_API_KEY"]])
rate_limiter = SlidingWindowRateLimiter(max_requests=30, window_seconds=60.0)

# 1. Protect sensitive endpoints & enforce rate limits
auth_guard.authorize(endpoint="/api/v1/upload", headers=req_headers, audit_logger=audit)
rate_limiter.check_and_consume(client_id=client_ip, endpoint="/api/v1/upload", audit_logger=audit)

# 2. Secure CSV ingestion + SHA-256 registration + untrusted memo isolation
ingest = validate_and_ingest_csv(
    raw_bytes,
    filename=uploaded_filename,
    content_type=uploaded_mime,
    manifest=manifest,
    audit_logger=audit,
)

# 3. Verify stored file has not changed before running detection
verify_upload_integrity(ingest["upload_id"], stored_csv_path, manifest=manifest, audit_logger=audit)

# 4. Enforce bounded graph limits before M2 traversal
validate_graph_limits(
    num_nodes=graph.number_of_nodes(),
    num_edges=graph.number_of_edges(),
    max_cycle_length=5,
    max_path_depth=5,
    time_window_hours=24.0,
    audit_logger=audit,
)

# 5. Optional AI narrative is strictly non-overriding
account_risk = attach_ai_summary(account_risk, ai_summary_json, audit_logger=audit)
```

---

## 6. Node.js / Express Bridge (For Member 1 `backend/src/server.js`)

Since Member 1's backend runs in Node.js (`Express`), invoke [risk_engine/cli.py](../risk_engine/cli.py) over stdin/stdout JSON:

```js
const { spawnSync } = require('child_process');
const path = require('path');

const repoRoot = path.resolve(__dirname, '../..');
const pyBin = path.join(repoRoot, '.venv', 'bin', 'python');
const proc = spawnSync(pyBin, ['-m', 'risk_engine.cli'], {
  cwd: repoRoot,
  input: JSON.stringify({ transactions, evidence, networks, use_ml: true }),
  encoding: 'utf8',
  maxBuffer: 20 * 1024 * 1024
});
if (proc.status !== 0) throw new Error(proc.stderr || 'Risk engine failed');
const detectionResult = JSON.parse(proc.stdout);
// Returns { summary, networks, alerts, account_risks } aligned with both M1 & M4!
```

# FraudNet AI — Frontend ↔ Backend API Contract

This document defines the exact REST endpoints and JSON shapes consumed by the FraudNet AI frontend (`API_BASE = http://localhost:5000/api/v1`).

## 1. CSV Upload (`POST /api/v1/transactions/upload`)

**Request:** `multipart/form-data` with field `file` (`.csv`).

**Response (`200 OK`):**
```json
{
  "message": "CSV processed",
  "accepted_count": 11,
  "rejected_count": 0,
  "rejected_rows": [
    { "row": 3, "transaction_id": "TXN_BAD", "errors": ["Invalid amount: -50"] }
  ],
  "sample_transactions": []
}
```

## 2. Transactions List (`GET /api/v1/transactions`)

**Response (`200 OK`):**
```json
{
  "count": 11,
  "transactions": [
    {
      "transaction_id": "TXN001",
      "timestamp": "2026-12-20T10:00:00.000Z",
      "source_account": "ACC_101",
      "destination_account": "ACC_102",
      "amount": 50000,
      "currency": "INR",
      "dataset_source": "uploaded_csv"
    }
  ]
}
```

## 3. Detection Run (`POST /api/v1/detection/run`)

**Response (`200 OK`):**
```json
{
  "summary": {
    "total_transactions": 11,
    "networks_found": 2,
    "alerts_count": 3
  },
  "networks": [
    {
      "network_id": "NET_1",
      "accounts": ["ACC_101", "ACC_102", "ACC_103"],
      "alert_count": 1
    }
  ],
  "alerts": [
    {
      "pattern_type": "circular_transaction",
      "severity": "critical",
      "involved_account_ids": ["ACC_101", "ACC_102", "ACC_103"],
      "time_window": "2026-12-20T10:00:00Z – 10:20:00Z (20 min)",
      "supporting_transaction_ids": ["TXN001", "TXN002", "TXN003"],
      "short_explanation": "Cycle detected: ACC_101 -> ACC_102 -> ACC_103 -> ACC_101."
    }
  ]
}
```

Supported `pattern_type` values:
- `circular_transaction`
- `layering`
- `rapid_movement`
- `fan_in`
- `fan_out`

Supported `severity` values:
- `critical` | `high` | `medium` | `low` | `normal`

# FraudNet AI — API Contract (v1)

Base URL (local dev): `http://localhost:5000/api/v1`

> Aligned directly with `frontend/src/App.jsx` (Member 4). Graph detection logic stays out of Express route handlers.

## 1. Health / Status
- `GET /`, `GET /status`, `GET /api/v1/health`
- Response `200`:
  ```json
  {
    "status": "ok",
    "service": "FraudNet AI Backend",
    "transactionsLoaded": 0,
    "timestamp": "2026-12-29T08:00:00.000Z"
  }
  ```

## 2. Upload CSV
- `POST /api/v1/transactions/upload` (`multipart/form-data`, field name: `file`)
- Response `200`:
  ```json
  {
    "message": "CSV processed",
    "accepted_count": 25,
    "rejected_count": 0,
    "rejected_rows": [],
    "sample_transactions": []
  }
  ```
- Rejected row item:
  ```json
  {
    "row": 3,
    "transaction_id": "BAD_002",
    "errors": ["Invalid amount: -500"]
  }
  ```
- Missing required columns response `400`:
  ```json
  {
    "error": "Missing required CSV columns",
    "missing_columns": ["amount", "currency"]
  }
  ```

## 3. List Normalized Transactions
- `GET /api/v1/transactions`
- Response `200`:
  ```json
  {
    "count": 25,
    "transactions": []
  }
  ```

## 4. Run Detection
- `POST /api/v1/detection/run`
- Response `200`:
  ```json
  {
    "summary": {
      "total_transactions": 25,
      "networks_found": 2,
      "alerts_count": 3
    },
    "networks": [
      {
        "network_id": "NET_1",
        "accounts": ["BANK_A:ACC_C1", "BANK_B:ACC_C2", "BANK_C:ACC_C3"],
        "alert_count": 1
      }
    ],
    "alerts": [
      {
        "pattern_type": "circular_transaction",
        "severity": "critical",
        "involved_account_ids": ["BANK_A:ACC_C1", "BANK_B:ACC_C2", "BANK_C:ACC_C3"],
        "time_window": {
          "start": "2026-12-28T13:00:00Z",
          "end": "2026-12-28T13:40:00Z"
        },
        "supporting_transaction_ids": ["TXN_014", "TXN_015", "TXN_016"],
        "short_explanation": "Cycle detected: ACC_C1 -> ACC_C2 -> ACC_C3 -> ACC_C1."
      }
    ]
  }
  ```
- Standard `pattern_type` values: `circular_transaction`, `fan_in`, `fan_out`, `layering`, `rapid_forwarding`.
- Standard `severity` values: `critical`, `high`, `medium`, `low`.

## 5. Analytics Summary
- `GET /api/v1/analytics/summary`
- Response `200`:
  ```json
  {
    "total_transactions": 25,
    "total_accounts": 0,
    "currencies": ["INR"],
    "alerts_count": 0
  }
  ```

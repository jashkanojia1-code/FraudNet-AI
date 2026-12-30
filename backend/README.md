# FraudNet AI — Backend API

Node.js + Express REST API that handles CSV ingestion, row-level validation, in-memory dataset caching, summary analytics, and the bridge to the Python detection pipeline (`intelligence/pipeline.py`).

## Folder Structure

```text
backend/
├── scripts/
│   └── verify-endpoints.js      # End-to-end API + live detection pipeline verification
├── src/
│   ├── routes/
│   │   ├── analytics.js         # GET /api/v1/analytics/summary
│   │   ├── detection.js         # POST /api/v1/detection/run, GET /api/v1/detection/latest
│   │   └── transactions.js      # POST /api/v1/transactions/upload, GET /api/v1/transactions
│   ├── services/
│   │   ├── detectionClient.js   # Label stripping + Python subprocess / HTTP bridge
│   │   ├── ingestion.js         # Streaming CSV parser & cleanup of temp upload files
│   │   └── validation.js        # BOM-safe header check & per-row normalization
│   ├── store/
│   │   └── memoryStore.js       # In-memory store for active dataset & last detection
│   └── server.js                # Express app setup, health routes & error handlers
├── .env.example
└── package.json
```

## Setup & Run

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm start       # or `npm run dev` for watch mode (http://localhost:5000)
```

### Environment Variables (`.env`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `5000` | HTTP listen port |
| `PYTHON_BIN` | `python` | Override Python executable used to run `intelligence.pipeline` |
| `DETECTION_ENGINE_URL` | *(unset)* | Optional remote HTTP detection endpoint (`POST /detect`) overriding local Python |
| `DETECTION_MODE` | *(unset)* | Set to `disabled` to skip detection execution for Express-only smoke tests |

## API Endpoints

Full schema examples: [docs/api-contract.md](../docs/api-contract.md) and [docs/FRONTEND-BACKEND-CONTRACT.md](../docs/FRONTEND-BACKEND-CONTRACT.md).

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/`, `/status`, `/api/v1/health` | Service status and `transactionsLoaded` count |
| `POST` | `/api/v1/transactions/upload` | Upload CSV (`multipart/form-data`, field: `file`, max `20 MB`) |
| `GET` | `/api/v1/transactions` | Return normalized transactions sorted chronologically |
| `POST` | `/api/v1/detection/run` | Run `intelligence.pipeline` on unlabeled transactions; returns `summary`, `networks`, `alerts`, `account_risks` |
| `GET` | `/api/v1/detection/latest` | Return cached result from the last detection run (`404` if none yet) |
| `GET` | `/api/v1/analytics/summary` | Transaction/account counts, `volume_by_currency`, `networks_found`, `alerts_count` |

### Sample Response (`POST /api/v1/detection/run`)

```json
{
  "summary": {
    "total_transactions": 100,
    "networks_found": 8,
    "alerts_count": 30,
    "engine_connected": true
  },
  "networks": [
    { "network_id": "NET_1", "accounts": ["ACC066", "ACC067", "ACC068", "ACC069"], "alert_count": 6 }
  ],
  "alerts": [
    {
      "pattern_type": "circular_transaction",
      "severity": "high",
      "involved_account_ids": ["ACC066", "ACC067", "ACC068", "ACC069"],
      "time_window": { "start": "2026-12-11T02:30:00+00:00", "end": "2026-12-11T03:06:00+00:00" },
      "supporting_transaction_ids": ["FRAUD0042", "FRAUD0043", "FRAUD0044", "FRAUD0045"],
      "short_explanation": "Funds returned to ACC066 after 4 chronological transfers"
    }
  ]
}
```

## CSV Validation & Processing

Implemented in [validation.js](src/services/validation.js) and [ingestion.js](src/services/ingestion.js):

- Required columns: `transaction_id`, `timestamp`, `source_account`, `destination_account`, `amount`, `currency` (UTF-8 BOM stripped). Missing columns return HTTP `400` with `missing_columns`.
- Optional columns: `dataset_source` (defaults to `uploaded_csv`) and `label` (stored lowercase, stripped before detection).
- Invalid rows (missing fields, duplicate `transaction_id`, non-positive/non-numeric `amount`, invalid `timestamp`) are recorded in `rejected_rows` and skipped without failing valid rows.
- Valid headers with 0 data rows return HTTP `200` with `accepted_count: 0`, `rejected_count: 0`.
- Accepted rows are sorted ascending by timestamp; temporary multer upload files are deleted after parsing.

## How Detection Is Invoked

[detectionClient.js](src/services/detectionClient.js):
1. Removes any `label` field via `stripLabels()`.
2. Spawns `python -m intelligence.pipeline` with `{ transactions, use_ml: true }` on `stdin` (60s timeout).
3. Normalizes UI pattern names (`cycle` → `circular_transaction`, `rapid_forwarding` → `rapid_movement`) and caches the result in [memoryStore.js](src/store/memoryStore.js).

> Note: State lives in memory only; restarting Express clears loaded transactions and cached detection results.

## Verification

```powershell
npm --prefix backend test
```

[verify-endpoints.js](scripts/verify-endpoints.js) starts Express on port `5055` and checks health, valid upload (`sample_transactions.csv`), chronological ordering, live graph/ML detection for all 5 patterns, analytics summary, malformed CSV (`bad_transactions.csv`), empty CSV (`empty_transactions.csv`), and missing-column rejection (`400`).

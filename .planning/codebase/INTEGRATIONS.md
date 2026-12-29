# External Integrations

**Analysis Date:** 2026-12-29

## APIs & External Services

**Backend REST API (Internal):**
- Express API consumed by the React frontend via native `fetch` (`frontend/src/App.jsx` -> `http://localhost:5000/api/v1`)
  - `GET /api/v1/health` - Service health and loaded transaction count (`backend/src/server.js`)
  - `POST /api/v1/transactions/upload` - Multipart CSV upload (`form-data` key `file`) with row validation (`backend/src/server.js`, called by `handleFileUpload` in `frontend/src/App.jsx`)
  - `GET /api/v1/transactions` - Returns in-memory `storedTransactions` (`backend/src/server.js`)
  - `POST /api/v1/detection/run` - Stubbed detection endpoint returning empty `networks: []` and `alerts: []` with `total_transactions` count (`backend/src/server.js`, called by `handleRunDetection` in `frontend/src/App.jsx`)
  - Offline fallback: When `fetch` fails in `frontend/src/App.jsx`, the UI falls back to `MOCK_UPLOAD_RESULT` and `MOCK_DETECTION` from `frontend/src/mockData.js`

**External Third-Party APIs:**
- None detected (no external SDKs, cloud APIs, or third-party HTTP endpoints are called; `frontend/src/components/SocialTooltips.jsx` contains a static link to `https://github.com/jashkanojia1-code/FraudNet-AI`)

## Data Storage

**Databases:**
- None — transactions are held in an in-memory array (`let storedTransactions = []` in `backend/src/server.js`) and reset on server restart

**File Storage:**
- Local filesystem only:
  - `multer` writes uploaded CSV files temporarily to `backend/uploads/` and deletes them via `fs.unlink` after streaming (`backend/src/server.js`)
  - Sample CSV datasets stored in `sample_data/` (`sample_data/sample_transactions.csv`, `sample_data/bad_transactions.csv`, `sample_data/empty_transactions.csv`)

**Caching:**
- None

## Authentication & Identity

**Auth Provider:**
- None (UI-only mock sign-in modal)
  - Implementation: `frontend/src/components/LoginForm.jsx` collects `name` and `email` in local React state and updates `investigatorName` in `frontend/src/App.jsx` without backend verification, tokens, or sessions

## Monitoring & Observability

**Error Tracking:**
- None

**Logs:**
- Standard console output (`console.log` on server startup in `backend/src/server.js`)

## CI/CD & Deployment

**Hosting:**
- Local development only (no hosting configuration files present)

**CI Pipeline:**
- None

## Environment Configuration

**Required env vars:**
- `PORT` (optional) - Backend Express listen port in `backend/src/server.js`; defaults to `5000`

**Secrets location:**
- `.gitignore` excludes `.env`; no `.env` files exist in the repository

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

---

*Integration audit: 2026-12-29*

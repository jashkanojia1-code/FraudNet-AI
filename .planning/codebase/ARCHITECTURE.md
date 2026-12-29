<!-- refreshed: 2026-12-29 -->
# Architecture

**Analysis Date:** 2026-12-29

## System Overview

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Frontend SPA (React 19 + Vite)                     │
├──────────────────┬───────────────────────────┬───────────────────────┤
│   Dashboard UI   │  Graph & Chart Rendering  │    UI Primitives      │
│`frontend/src/    │`cytoscape` + `recharts`   │`frontend/src/         │
│App.jsx`          │in `frontend/src/App.jsx`  │components/*.jsx`      │
└────────┬─────────┴─────────────┬─────────────┴───────────────────────┘
         │ HTTP (fetch to http://localhost:5000/api/v1)
         │ Fallback to `frontend/src/mockData.js` on error
         ▼
┌──────────────────────────────────────────────────────────────────────┐
│                Backend REST API (Express 5 + Node.js)                │
│                      `backend/src/server.js`                         │
├──────────────────┬───────────────────────────┬───────────────────────┤
│  CSV Ingestion   │    Transaction Store      │   Detection Stub      │
│`multer` +        │`storedTransactions`       │`POST /api/v1/         │
│`csv-parser`      │(in-memory array)          │detection/run`         │
└────────┬─────────┴───────────────────────────┴───────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  Ephemeral File Upload Directory                     │
│                       `backend/uploads/`                             │
└──────────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Dashboard Root | Application state, API calls, Cytoscape graph lifecycle, Recharts bar chart, alert filtering, and layout | `frontend/src/App.jsx` |
| Frontend Entry | Mounts `App` inside React `StrictMode` onto `#root` | `frontend/src/main.jsx` |
| Mock Data Provider | Provides `MOCK_UPLOAD_RESULT` and `MOCK_DETECTION` payloads for initial state and offline fallback | `frontend/src/mockData.js` |
| UI Components | Reusable styled-components primitives (`FancyButton`, `CoolInput`, `SeverityTabs`, `ToggleSwitch`, `FancyCheckbox`, `ErrorAlertCard`, `GhostLoader`, `SocialTooltips`, `LoginForm`) | `frontend/src/components/*.jsx` |
| Express API Server | HTTP server, CORS/JSON middleware, CSV upload/validation, in-memory storage, and stubbed detection endpoint | `backend/src/server.js` |

## Pattern Overview

**Overall:** Two-tier Client–Server SPA + REST API with offline mock fallback

**Key Characteristics:**
- Monolithic single-file frontend controller (`frontend/src/App.jsx`) managing all state, side effects, and visualization rendering without a router or external state library.
- Monolithic single-file backend (`backend/src/server.js`) combining routing, validation, and in-memory state with no database or separate service layer.
- Graceful offline degradation: `handleFileUpload` and `handleRunDetection` in `frontend/src/App.jsx` catch network/HTTP errors and fall back to `MOCK_UPLOAD_RESULT` and `MOCK_DETECTION` from `frontend/src/mockData.js`.

## Layers

**Presentation & Visualization Layer:**
- Purpose: Renders the investigation dashboard, interactive transaction network graph, pattern distribution chart, and filterable alert/network panels.
- Location: `frontend/src/App.jsx`, `frontend/src/components/`
- Contains: React functional components, Tailwind CSS utility classes (`@import "tailwindcss";` in `frontend/src/index.css`), and `styled-components` wrappers.
- Depends on: `cytoscape`, `recharts`, `lucide-react`, `styled-components`, `frontend/src/mockData.js`, and backend HTTP endpoints.
- Used by: Browser client via `frontend/index.html` and `frontend/src/main.jsx`.

**API & Ingestion Layer:**
- Purpose: Exposes REST endpoints under `/api/v1/*`, parses uploaded CSV files, validates canonical transaction fields, and returns detection results.
- Location: `backend/src/server.js`
- Contains: Express 5 route handlers (`GET /api/v1/health`, `POST /api/v1/transactions/upload`, `GET /api/v1/transactions`, `POST /api/v1/detection/run`), `multer` file upload middleware, and `csv-parser` stream pipeline.
- Depends on: `express`, `cors`, `multer`, `csv-parser`, Node.js `fs` and `path`.
- Used by: Frontend `fetch` calls to `http://localhost:5000/api/v1`.

**Storage Layer:**
- Purpose: Holds parsed transactions in memory and temporarily buffers uploaded CSV files on disk during parsing.
- Location: `let storedTransactions = []` in `backend/src/server.js:18`, temporary files in `backend/uploads/`.
- Contains: Normalized transaction objects (`transaction_id`, `timestamp`, `source_account`, `destination_account`, `amount`, `currency`, `dataset_source`).
- Depends on: Local filesystem (`backend/uploads/`) and Node.js process memory.
- Used by: `GET /api/v1/health`, `POST /api/v1/transactions/upload`, `GET /api/v1/transactions`, and `POST /api/v1/detection/run`.

## Data Flow

### Primary Request Path: CSV Upload & Validation

1. User selects a `.csv` file in the header file input (`frontend/src/App.jsx:239-243`), triggering `handleFileUpload` (`frontend/src/App.jsx:169-186`).
2. Frontend sends `multipart/form-data` with key `file` via `POST http://localhost:5000/api/v1/transactions/upload`.
3. `multer` writes the uploaded file to `backend/uploads/` (`backend/src/server.js:12-16`).
4. `fs.createReadStream` pipes the file through `csv-parser` (stripping UTF-8 BOM and trimming headers) (`backend/src/server.js:46-47`).
5. Each row is validated for required fields (`transaction_id`, `timestamp`, `source_account`, `destination_account`, `amount`, `currency`), duplicate `transaction_id`, positive numeric `amount`, and valid `timestamp` (`backend/src/server.js:31-76`).
6. On stream `end`, the temp file is deleted via `fs.unlink`, `storedTransactions` is replaced with `accepted`, and JSON summary (`accepted_count`, `rejected_count`, `rejected_rows`, `sample_transactions`) is returned (`backend/src/server.js:90-101`).
7. Frontend updates `uploadInfo` and renders the validation report (`frontend/src/App.jsx:260-285`). If the backend is unreachable, `catch` loads `MOCK_UPLOAD_RESULT` (`frontend/src/App.jsx:180-182`).

### Secondary Flow: Detection & Graph Visualization

1. User clicks "Run Detection" (`frontend/src/App.jsx:245-247`), invoking `handleRunDetection` (`frontend/src/App.jsx:188-209`).
2. Frontend sends `POST http://localhost:5000/api/v1/detection/run`.
3. Backend currently returns a stubbed empty detection payload (`networks_found: 0`, `alerts_count: 0`, `networks: []`, `alerts: []`) referencing `storedTransactions.length` (`backend/src/server.js:116-127`). On network failure, frontend falls back to `MOCK_DETECTION` (`frontend/src/App.jsx:202-206`).
4. `filteredAlerts` is derived via `useMemo` from `severityFilter`, `accountQuery`, and `selectedNetwork` (`frontend/src/App.jsx:44-55`).
5. A `useEffect` hook builds Cytoscape nodes and directed edges from `filteredAlerts` (or only `selectedAlert` when `highlightOnly` is enabled), destroys any previous `cyRef.current` instance, and renders a `circle` layout (`frontend/src/App.jsx:73-156`).
6. A second `useEffect` toggles the `.highlighted` class on Cytoscape nodes and edges matching `selectedAlert` (`frontend/src/App.jsx:158-167`).

**State Management:**
- All frontend state is managed locally in `App` via `useState`, `useMemo`, `useEffect`, and `useRef` (`frontend/src/App.jsx:18-33`).
- `investigatorName` is client-only state updated by `LoginForm` (`frontend/src/components/LoginForm.jsx`) without backend persistence or authentication.
- `reviewedMap` tracks alert review checkboxes in browser memory only (`frontend/src/App.jsx:26`).

## Key Abstractions

**Canonical Transaction Record:**
- Purpose: Standardized schema for ingested financial transactions.
- Examples: `backend/src/server.js:79-87`, `sample_data/sample_transactions.csv`
- Pattern: Plain object `{ transaction_id, timestamp, source_account, destination_account, amount, currency, dataset_source }`.

**Alert & Network Detection Payload:**
- Purpose: Represents detected suspicious patterns and grouped account networks for dashboard rendering.
- Examples: `frontend/src/mockData.js:17-50`, `backend/src/server.js:117-126`
- Pattern: `{ summary: { total_transactions, networks_found, alerts_count }, networks: [...], alerts: [...] }` where each alert contains `pattern_type`, `severity`, `involved_account_ids`, `supporting_transaction_ids`, and `short_explanation`.

## Entry Points

**Backend Server:**
- Location: `backend/src/server.js`
- Triggers: `node backend/src/server.js` (listens on `process.env.PORT || 5000`)
- Responsibilities: Initializes Express app, ensures `backend/uploads/` exists, registers 4 `/api/v1/*` routes, and binds HTTP port.

**Frontend Application:**
- Location: `frontend/index.html` → `frontend/src/main.jsx` → `frontend/src/App.jsx`
- Triggers: Vite dev server (`npm run dev` in `frontend/`) or static bundle in `frontend/dist/`
- Responsibilities: Mounts React root and renders the investigation dashboard.

## Architectural Constraints

- **Single-process in-memory state:** `storedTransactions` in `backend/src/server.js:18` is a module-level array; restarting the server clears all uploaded transactions, and concurrent uploads overwrite `storedTransactions`.
- **Hardcoded API origin:** `API_BASE` in `frontend/src/App.jsx:15` is hardcoded to `'http://localhost:5000/api/v1'` with no environment variable or Vite proxy configuration.
- **No authentication or persistence:** `LoginForm` (`frontend/src/components/LoginForm.jsx`) only sets local React state (`investigatorName`).
- **Stubbed detection engine:** `POST /api/v1/detection/run` (`backend/src/server.js:116-127`) does not execute graph/fraud detection algorithms; rich detection results are only present in `frontend/src/mockData.js`.

## Anti-Patterns

### Full Cytoscape Instance Destruction on Selection Change

**What happens:** The Cytoscape initialization `useEffect` in `frontend/src/App.jsx:73-156` includes `selectedAlert` in its dependency array (`[filteredAlerts, highlightOnly, selectedAlert]`), destroying and recreating the entire graph whenever `selectedAlert` changes—even when `highlightOnly` is `false`.
**Why it's wrong:** Rebuilding the Cytoscape instance and re-running the `circle` layout on every alert click causes unnecessary DOM/canvas teardown and resets user pan/zoom state, duplicating work handled by the separate highlight `useEffect` (`frontend/src/App.jsx:158-167`).
**Do this instead:** Only rebuild the Cytoscape graph when `filteredAlerts` or `highlightOnly` changes (or when `highlightOnly` is `true` and `selectedAlert` changes), and rely on the dedicated class-toggling effect (`frontend/src/App.jsx:158-167`) for selection highlighting.

### Overwriting Shared Global Transaction State per Upload

**What happens:** `POST /api/v1/transactions/upload` replaces `storedTransactions = accepted` (`backend/src/server.js:92`) globally for all clients.
**Why it's wrong:** Multiple requests or sessions overwrite each other's dataset, and a failed or empty upload wipes previously loaded transactions.
**Do this instead:** Scope uploaded datasets by session/upload ID or persist them in a database/store rather than a single mutable module-level array.

## Error Handling

**Strategy:** Try/catch with mock fallback on the frontend; HTTP status codes (`400`/`500`) and stream error handlers on the backend.

**Patterns:**
- Frontend async handlers (`handleFileUpload`, `handleRunDetection` in `frontend/src/App.jsx:169-209`) catch any network or non-OK response error, fall back to `MOCK_UPLOAD_RESULT` / `MOCK_DETECTION`, and update `statusMsg`.
- Backend CSV upload (`backend/src/server.js:30-106`) collects per-row validation errors into `rejected_rows` without aborting valid rows, unlinks temporary files on both `end` and `error` events, and returns `400` when `req.file` is missing or `500` on stream error.

## Cross-Cutting Concerns

**Logging:** `console.log` for server startup in `backend/src/server.js:130`; no structured logging framework.
**Validation:** Row-level CSV schema validation in `backend/src/server.js:48-88` (required fields, unique `transaction_id` within file, positive numeric `amount`, parseable `timestamp`).
**Authentication:** None; `frontend/src/components/LoginForm.jsx` is a UI-only modal setting `investigatorName`.

---

*Architecture analysis: 2026-12-29*

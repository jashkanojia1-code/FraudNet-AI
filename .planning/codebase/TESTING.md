# Testing Patterns

**Analysis Date:** 2026-12-29

## Test Framework

**Runner:**
- Not configured. No test runner (Jest, Vitest, Mocha, or `node:test`) is installed in `package.json` or `frontend/package.json`.
- Root `package.json` contains only the default `npm init` placeholder script:
  ```json
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
  }
  ```
- `frontend/package.json` defines `dev`, `build`, `lint`, and `preview` scripts, with no `test` script:
  ```json
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "oxlint",
    "preview": "vite preview"
  }
  ```

**Assertion Library:**
- Not detected.

**Run Commands:**
```bash
# No automated tests exist; only static linting is available in frontend:
cd frontend && npm run lint       # Runs oxlint (exits 0 with 3 warnings in src/App.jsx)
cd frontend && npm run build      # Verifies Vite production bundle
```

## Test File Organization

**Location:**
- No `*.test.*` or `*.spec.*` files exist anywhere in the repository (`backend/`, `frontend/`, or root).

**Naming:**
- Not established.

**Structure:**
```text
FraudNet-AI/
├── backend/src/server.js         # Untested Express API
├── frontend/src/
│   ├── App.jsx                   # Untested main dashboard
│   ├── mockData.js               # Static mock payloads for offline fallback
│   └── components/*.jsx          # 9 untested UI components
└── sample_data/                  # Manual CSV test inputs
    ├── sample_transactions.csv
    ├── bad_transactions.csv
    └── empty_transactions.csv
```

## Test Structure

**Suite Organization:**
- Not applicable — no automated test suites exist.

**Patterns:**
- Verification is currently manual:
  - Frontend linting via `oxlint` (`frontend/.oxlintrc.json`) enforces `react/rules-of-hooks` (error) and `react/only-export-components` (warn).
  - Running `npm run lint` in `frontend/` currently exits with code `0` and emits 3 warnings in `frontend/src/App.jsx`:
    - `react(set-state-in-effect)` at line 70 (`setSelectedAlert` called synchronously inside `useEffect`)
    - `react-hooks(exhaustive-deps)` at lines 43 and 56 (`allAlerts` array reference changes every render)

## Mocking

**Framework:**
- None (no Vitest/Jest mocking).

**Patterns:**
- Instead of test mocks, the frontend uses an inline runtime fallback module (`frontend/src/mockData.js`) when the backend API (`http://localhost:5000/api/v1`) is unreachable:
  ```jsx
  // frontend/src/App.jsx
  const [detection, setDetection] = useState(MOCK_DETECTION);
  ```
  - `MOCK_UPLOAD_RESULT` simulates `/api/v1/transactions/upload` (`accepted_count: 11`, `rejected_count: 0`, 1 sample transaction).
  - `MOCK_DETECTION` simulates `/api/v1/detection/run` (2 networks: `NET_1`, `NET_2`; 3 alerts: `circular_transaction`, `fan_in`, `fan_out`).

**What to Mock (when adding tests):**
- `fetch` calls to `API_BASE` (`http://localhost:5000/api/v1`) in `frontend/src/App.jsx`.
- `cytoscape` instance creation/destruction in `frontend/src/App.jsx` (requires canvas/DOM geometry not present in jsdom).
- Filesystem/stream cleanup (`fs.unlink`) or `multer` temp file uploads in `backend/src/server.js`.

**What NOT to Mock:**
- CSV row validation logic in `backend/src/server.js` (required fields, duplicate `transaction_id`, positive numeric `amount`, valid ISO `timestamp`).
- Alert filtering and chart aggregation (`filteredAlerts`, `chartData`, `sevCounts`) in `frontend/src/App.jsx`.

## Fixtures and Factories

**Test Data:**
- `sample_data/sample_transactions.csv`: Valid 11-row CSV (`TXN001`–`TXN011`) covering circular (`ACC_101`→`ACC_102`→`ACC_103`→`ACC_101`), chain (`ACC_201`–`ACC_204`), fan-in (`ACC_301`–`ACC_303`→`ACC_300`), and fan-out (`ACC_300`→`ACC_304`–`ACC_305`) transaction patterns.
- `sample_data/bad_transactions.csv` and `sample_data/empty_transactions.csv`: Note that both files currently contain PowerShell generator scripts (`[System.IO.File]::WriteAllText(...)` targeting `C:\Users\DELL\FraudNet-AI\sample_data\...`) rather than raw CSV content. If uploaded directly to `/api/v1/transactions/upload`, `csv-parser` will parse PowerShell script lines instead of CSV rows.
- `frontend/src/mockData.js`: Provides `MOCK_UPLOAD_RESULT` and `MOCK_DETECTION` JS object fixtures.

**Location:**
- `sample_data/` (CSV fixtures for manual upload testing)
- `frontend/src/mockData.js` (JS fixtures for frontend state)

## Coverage

**Requirements:** None enforced.

**View Coverage:**
- Not configured.

## Test Types

**Unit Tests:**
- Not used.

**Integration Tests:**
- Not used.

**E2E Tests:**
- Not used.

## Common Patterns

**Async Testing:**
- Not established. When adding tests:
  - Backend Express routes (`GET /api/v1/health`, `POST /api/v1/transactions/upload`, `GET /api/v1/transactions`, `POST /api/v1/detection/run`) in `backend/src/server.js` can be tested with `supertest` once `app` is exported separately from `app.listen(PORT)`.
  - Frontend async handlers (`handleFileUpload`, `handleRunDetection`) in `frontend/src/App.jsx` can be tested with Vitest + React Testing Library by mocking `globalThis.fetch`.

**Error Testing:**
- Backend error paths to cover in `backend/src/server.js`:
  - `400` when `req.file` is missing on `POST /api/v1/transactions/upload`.
  - Row-level rejection for missing required fields, duplicate `transaction_id`, non-positive/NaN `amount`, and invalid `timestamp`.
  - `500` on CSV stream `error` event.
- Frontend error/fallback paths to cover in `frontend/src/App.jsx`:
  - Non-OK HTTP responses and network failures falling back to `MOCK_UPLOAD_RESULT` / `MOCK_DETECTION` and updating `statusMsg`.

---

*Testing analysis: 2026-12-29*

# Codebase Concerns

**Analysis Date:** 2026-12-29

## Tech Debt

**Stubbed Detection Engine:**
- Issue: `POST /api/v1/detection/run` is a stub that ignores `storedTransactions` and always returns empty `networks: []` and `alerts: []` with `networks_found: 0` and `alerts_count: 0`.
- Files: `backend/src/server.js` (lines 116–126)
- Impact: Running detection against a live backend clears the dashboard's mock alerts and displays zero findings, even when valid transactions have been uploaded.
- Fix approach: Implement graph-based fraud pattern detection modules (circular transactions, fan-in, fan-out, mule chains) under `backend/src/` and invoke them from `POST /api/v1/detection/run`.

**Tailwind CSS v4 Vite Plugin Missing:**
- Issue: `@tailwindcss/vite` (`^4.3.5`) and `tailwindcss` (`^4.3.5`) are listed in `frontend/package.json` and `frontend/src/index.css` uses `@import "tailwindcss";`, but `frontend/vite.config.js` only configures `plugins: [react()]` without `tailwindcss()`.
- Files: `frontend/vite.config.js`, `frontend/package.json`, `frontend/src/index.css`, `frontend/src/App.jsx`
- Impact: Tailwind utility classes used throughout `frontend/src/App.jsx` are not compiled by Vite unless the `@tailwindcss/vite` plugin is registered.
- Fix approach: Import `tailwindcss from '@tailwindcss/vite'` and add `tailwindcss()` to the `plugins` array in `frontend/vite.config.js`.

**Mixed Styling Systems & Unused Dependencies/Scripts:**
- Issue: `styled-components` (`^6.7.0`) is installed in both root `package.json` (unused by `backend/src/server.js`) and `frontend/package.json`, mixing CSS-in-JS components (`frontend/src/components/*.jsx`) with Tailwind utility classes (`frontend/src/App.jsx`). Root `package.json` also declares `"main": "index.js"` (non-existent), includes unused `dotenv` and `nodemon` dependencies, and lacks backend `"start"`/`"dev"` scripts.
- Files: `package.json`, `frontend/package.json`, `backend/src/server.js`
- Impact: Confusing dependency graph and no standard command to start or watch the backend server.
- Fix approach: Remove `styled-components` from root `package.json`, add `"start": "node backend/src/server.js"` and `"dev": "nodemon backend/src/server.js"` scripts (or add a dedicated `backend/package.json`), and initialize `dotenv` if environment variables are used.

**Unused Vite Scaffold Files:**
- Issue: Default Vite template CSS (`frontend/src/App.css`, 184 lines), unused assets (`frontend/src/assets/hero.png`, `frontend/src/assets/react.svg`, `frontend/src/assets/vite.svg`), and default `<title>frontend</title>` in `frontend/index.html` remain in the codebase.
- Files: `frontend/src/App.css`, `frontend/index.html`, `frontend/src/assets/`
- Impact: Dead code and unbranded browser tab title.
- Fix approach: Remove unused scaffold CSS/assets and update `<title>` in `frontend/index.html` to `FraudNet AI`.

**Hardcoded Backend URL & Silent Mock Fallback:**
- Issue: `API_BASE` is hardcoded to `http://localhost:5000/api/v1` in `frontend/src/App.jsx` (line 15). Both `handleFileUpload` (lines 150–169) and `handleRunDetection` (lines 171–190) catch all HTTP/network errors and silently load `MOCK_UPLOAD_RESULT` or `MOCK_DETECTION`.
- Files: `frontend/src/App.jsx` (lines 15, 150–190), `frontend/src/mockData.js`
- Impact: Cannot point the frontend to a non-localhost backend without editing source code; real server errors (e.g., 400/500 responses) are masked as "Backend offline" mock data.
- Fix approach: Use `import.meta.env.VITE_API_BASE` (or a Vite dev proxy in `frontend/vite.config.js`), and distinguish network failures from HTTP error responses.

## Known Bugs

**Corrupted Sample CSV Files:**
- Issue: `sample_data/bad_transactions.csv` and `sample_data/empty_transactions.csv` contain PowerShell generator script code (`$utf8NoBom = New-Object System.Text.UTF8Encoding($false)...`) instead of CSV data.
- Files: `sample_data/bad_transactions.csv`, `sample_data/empty_transactions.csv`
- Trigger: Uploading either file via the "Upload CSV" control or `POST /api/v1/transactions/upload`.
- Workaround: Use `sample_data/sample_transactions.csv` (which contains valid CSV rows) or manually extract the CSV strings from the PowerShell scripts.

**Inaccurate Graph Edge Construction in Cytoscape:**
- Issue: `frontend/src/App.jsx` (lines 77–94) builds Cytoscape edges by chaining `alert.involved_account_ids[i] -> alert.involved_account_ids[i + 1]` instead of using actual transaction `source_account -> destination_account` pairs.
- Files: `frontend/src/App.jsx` (lines 77–94), `frontend/src/mockData.js`
- Trigger: Rendering `circular_transaction` (omits the closing cycle edge `ACC_103 -> ACC_101`), `fan_in` (renders a linear chain `ACC_300 -> ACC_301 -> ACC_302 -> ACC_303` instead of 3 incoming edges into `ACC_300`), or `fan_out` (renders `ACC_300 -> ACC_304 -> ACC_305` instead of 2 outgoing edges from `ACC_300`).
- Workaround: None; requires passing edge/transaction lists from the detection payload or joining `supporting_transaction_ids` with loaded transactions.

**Missing Medium Severity Filter:**
- Issue: `MOCK_DETECTION.alerts` contains an alert with `severity: 'medium'` (`fan_out`), but `sevCounts` and `SeverityTabs` only support `all`, `critical`, and `high`.
- Files: `frontend/src/App.jsx` (lines 39–43), `frontend/src/components/SeverityTabs.jsx`, `frontend/src/mockData.js` (line 44)
- Trigger: Filtering by severity when `medium` or `low` alerts are present; users can only view `medium` alerts under `All`.
- Workaround: Select the `All` tab.

## Security Considerations

**Unauthenticated API & Mock-Only Login:**
- Risk: All backend endpoints (`/api/v1/health`, `/api/v1/transactions`, `/api/v1/transactions/upload`, `/api/v1/detection/run`) have no authentication or authorization checks. `LoginForm` only updates local `investigatorName` React state without credentials or session tokens.
- Files: `backend/src/server.js`, `frontend/src/components/LoginForm.jsx`, `frontend/src/App.jsx` (lines 30, 195)
- Current mitigation: None.
- Recommendations: Add token/session authentication middleware on the backend if deployed beyond local hackathon use.

**Unrestricted CORS & Unbounded File Uploads:**
- Risk: `app.use(cors())` (`backend/src/server.js:11`) allows requests from any origin. `multer({ dest: uploadDir })` (`backend/src/server.js:17`) imposes no `limits.fileSize` or MIME/extension validation, exposing the server to disk/memory exhaustion via large uploads.
- Files: `backend/src/server.js` (lines 11, 14–17, 30)
- Current mitigation: Uploaded temp files are unlinked after CSV parsing completes or errors (`backend/src/server.js:87, 100`).
- Recommendations: Restrict `cors({ origin: ... })` to expected frontend origins and configure `multer` `limits: { fileSize: ... }` and `fileFilter`.

## Performance Bottlenecks

**Full Cytoscape Graph Teardown on Alert Selection:**
- Problem: Clicking any alert in the alert list destroys and recreates the entire Cytoscape instance and recomputes the `circle` layout.
- Files: `frontend/src/App.jsx` (lines 73–147)
- Cause: `selectedAlert` is included in the `useEffect` dependency array that initializes `cytoscape(...)`, even though highlighting is already handled in a separate `useEffect` (lines 149–156).
- Improvement path: Remove `selectedAlert` from the graph initialization `useEffect` dependencies when `highlightOnly` is `false`, or update elements in-place via `cy.json()` / `cy.batch()`.

**Unbounded Synchronous-Style In-Memory CSV Buffering:**
- Problem: `POST /api/v1/transactions/upload` accumulates all `accepted` and `rejected` rows in memory arrays and returns all `rejected_rows` and `GET /api/v1/transactions` returns the entire `storedTransactions` array without pagination.
- Files: `backend/src/server.js` (lines 39–98, 106–111)
- Cause: No pagination, streaming response, or row-count cap.
- Improvement path: Add pagination/limits on `GET /api/v1/transactions` and cap `rejected_rows` returned in the upload response.

## Fragile Areas

**In-Memory Transaction State:**
- Files: `backend/src/server.js` (lines 19, 88)
- Why fragile: `storedTransactions` is a module-level array that resets on process restart and is completely overwritten on every new CSV upload (`storedTransactions = accepted`). Duplicate `transaction_id` checks (`seenIds`) only apply within a single upload.
- Safe modification: Extract a storage/repository module before adding persistence (SQLite/PostgreSQL) or multi-dataset support.
- Test coverage: None.

**Accessibility in Custom Styled Components:**
- Files: `frontend/src/components/FancyCheckbox.jsx` (line 25), `frontend/src/components/ToggleSwitch.jsx` (line 48), `frontend/src/components/SeverityTabs.jsx` (line 39), `frontend/src/App.jsx` (line 379)
- Why fragile: Native `<input>` elements use `display: none`, removing them from the tab order and breaking keyboard navigation/focus rings; alert cards use clickable `<div>` elements instead of semantic `<button>` elements.
- Safe modification: Replace `display: none` with visually-hidden (`sr-only`) CSS rules and use semantic interactive elements.
- Test coverage: None.

## Scaling Limits

**Single-Process In-Memory Storage & Client-Side Graph Layout:**
- Current capacity: Tested with 11 sample transactions (`sample_data/sample_transactions.csv`).
- Limit: Large CSVs (tens of thousands of rows) will bloat Node.js heap (`storedTransactions`) and freeze the browser when Cytoscape renders all nodes/edges in a single `circle` layout.
- Scaling path: Persist transactions in a database with indexed queries, paginate API responses, and filter/cluster graph nodes server-side before sending to Cytoscape.

## Dependencies at Risk

**None detected for security advisories**, though `package.json` (root) and `frontend/package.json` use caret ranges for major recent releases (`express: ^5.3.0`, `multer: ^2.5.0`, `react: ^19.3.1`, `vite: ^8.4.5`, `@tailwindcss/vite: ^4.3.5`) without a unified workspace configuration.

## Missing Critical Features

**Fraud Detection Algorithms:**
- Problem: `POST /api/v1/detection/run` (`backend/src/server.js:116-126`) has no detection logic implemented.
- Blocks: End-to-end live fraud detection on uploaded CSV datasets.

**Persistent Alert Review & Investigator Workflow:**
- Problem: `reviewedMap` (`frontend/src/App.jsx:25`) and `investigatorName` (`frontend/src/App.jsx:30`) exist only in component state and are lost on page refresh.
- Blocks: Multi-session investigation tracking and audit trails.

## Test Coverage Gaps

**Zero Automated Tests Across Backend and Frontend:**
- What's not tested: CSV validation rules (`backend/src/server.js:46-83`), upload/health/detection endpoints, React filtering/graph/upload state in `frontend/src/App.jsx`, and all UI components in `frontend/src/components/`.
- Files: `package.json` (line 7: `"test": "echo \"Error: no test specified\" && exit 1"`), `frontend/package.json` (no test script)
- Risk: Regressions in CSV parsing, validation, or UI state go undetected.
- Priority: High

---

*Concerns audit: 2026-12-29*

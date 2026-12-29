# Coding Conventions

**Analysis Date:** 2026-12-29

## Naming Patterns

**Files:**
- React components in `frontend/src/components/` use PascalCase with `.jsx` extension: `FancyButton.jsx`, `CoolInput.jsx`, `SeverityTabs.jsx`, `ErrorAlertCard.jsx`, `LoginForm.jsx`, `GhostLoader.jsx`, `ToggleSwitch.jsx`, `FancyCheckbox.jsx`, `SocialTooltips.jsx`.
- Application entry and root component use `main.jsx` and `App.jsx` (`frontend/src/main.jsx`, `frontend/src/App.jsx`).
- Non-component JS modules use camelCase with `.js` extension: `frontend/src/mockData.js`, `backend/src/server.js`.
- Stylesheets match their paired component or entry file: `frontend/src/App.css`, `frontend/src/index.css`.

**Functions:**
- React component functions use PascalCase matching the filename: `export default function FancyButton(...)` (`frontend/src/components/FancyButton.jsx`).
- Event handlers and helper functions use camelCase with a `handle` prefix for UI events: `handleFileUpload`, `handleRunDetection` (`frontend/src/App.jsx`), `handleSubmit` (`frontend/src/components/LoginForm.jsx`).

**Variables:**
- Local state, refs, and derived values use camelCase: `uploadInfo`, `selectedAlert`, `cyContainerRef`, `filteredAlerts` (`frontend/src/App.jsx`).
- Module-level constants use `UPPER_SNAKE_CASE`: `API_BASE` (`frontend/src/App.jsx`), `MOCK_DETECTION`, `MOCK_UPLOAD_RESULT` (`frontend/src/mockData.js`), `PORT` (`backend/src/server.js`).
- Styled-components wrappers consistently use `StyledWrapper` (and `Overlay` for modal backdrops in `frontend/src/components/LoginForm.jsx`).
- Transient props passed to `styled-components` use the `$` prefix to prevent DOM forwarding: `$index` in `frontend/src/components/SeverityTabs.jsx`.
- Data payloads and API fields (CSV columns, JSON response keys, mock data) use `snake_case`: `transaction_id`, `source_account`, `destination_account`, `accepted_count`, `rejected_count`, `involved_account_ids`, `pattern_type` (`backend/src/server.js`, `frontend/src/mockData.js`).

**Types:**
- Not applicable — the codebase uses plain JavaScript (`.js`/`.jsx`) without TypeScript or JSDoc type annotations. `@types/react` and `@types/react-dom` are installed in `frontend/package.json` `devDependencies` for editor/IDE support only.

## Code Style

**Formatting:**
- No formatter config (`.prettierrc`, `biome.json`, `.editorconfig`) is present.
- Indentation is 2 spaces across both `frontend/` and `backend/`.
- Strings use single quotes in JS/JSX (`'all'`, `'express'`), double quotes in JSX attributes (`className="..."`, `type="text"`), and semicolons are used consistently (except `frontend/src/main.jsx` and `frontend/vite.config.js`, which omit semicolons from the Vite starter template).
- Line endings are mixed across the repo: `backend/src/server.js` and `frontend/src/index.css` use CRLF, while `frontend/src/App.jsx` and `frontend/src/components/*.jsx` use LF.

**Linting:**
- Frontend uses `oxlint` (`^1.98.0`) configured in `frontend/.oxlintrc.json`:
  ```json
  {
    "$schema": "./node_modules/oxlint/configuration_schema.json",
    "plugins": ["react", "oxc"],
    "rules": {
      "react/rules-of-hooks": "error",
      "react/only-export-components": ["warn", { "allowConstantExport": true }]
    }
  }
  ```
- Run via `npm run lint` inside `frontend/` (`frontend/package.json`).
- Backend (`backend/src/server.js`) and root (`package.json`) have no linter configured.

## Styling Conventions

**Hybrid Tailwind CSS + `styled-components`:**
- Layout, spacing, typography, cards, and responsive grids use Tailwind CSS v4 utility classes (`@import "tailwindcss";` in `frontend/src/index.css`, loaded via `@tailwindcss/vite` in `frontend/package.json`).
- Reusable interactive/animated UI primitives in `frontend/src/components/` use `styled-components` (`^6.7.0`) with a `<StyledWrapper>` container wrapping semantic class names:
  ```jsx
  import styled from 'styled-components';

  export default function FancyButton({ children, onClick, disabled }) {
    return (
      <StyledWrapper>
        <button className="button type1" onClick={onClick} disabled={disabled}>
          <span className="btn-txt">{children}</span>
        </button>
      </StyledWrapper>
    );
  }

  const StyledWrapper = styled.div`
    .button { /* ... */ }
  `;
  ```
- Keep `styled-components` wrappers scoped to individual component files; use Tailwind classes in `frontend/src/App.jsx` for page-level composition.

## Import Organization

**Frontend (`"type": "module"` in `frontend/package.json`):**
1. React core hooks (`import { useEffect, useMemo, useRef, useState } from 'react';`)
2. Third-party libraries (`cytoscape`, `recharts`, `lucide-react`, `styled-components`)
3. Local data/utilities (`./mockData`)
4. Local components (`./components/...`)
5. Stylesheets (`./index.css` in `frontend/src/main.jsx`)

**Backend (`"type": "commonjs"` in `package.json`):**
- Uses `require(...)` at the top of `backend/src/server.js` (`express`, `cors`, `multer`, `csv-parser`, `fs`, `path`).

**Path Aliases:**
- None configured. All local imports use relative paths (`./components/FancyButton`, `./mockData`).

## Error Handling

**Frontend (`frontend/src/App.jsx`):**
- `fetch` calls wrap `try / catch / finally`, check `if (!res.ok) throw new Error(...)`, and fall back silently to mock data (`MOCK_UPLOAD_RESULT`, `MOCK_DETECTION`) while updating `statusMsg` to inform the user that the backend is offline:
  ```jsx
  try {
    const res = await fetch(`${API_BASE}/detection/run`, { method: 'POST' });
    if (!res.ok) throw new Error('Detection failed');
    const data = await res.json();
    // update state...
  } catch {
    setDetection(MOCK_DETECTION);
    setSelectedAlert(MOCK_DETECTION.alerts[0] || null);
    setStatusMsg('Backend offline — showing mock detection results.');
  } finally {
    setLoading(false);
  }
  ```
- Validation errors from CSV uploads are displayed inline via `ErrorAlertCard` (`frontend/src/components/ErrorAlertCard.jsx`).

**Backend (`backend/src/server.js`):**
- Synchronous guard clauses return HTTP `400` with `{ error: '...' }` (e.g., missing `req.file`).
- Row-level CSV validation accumulates error strings into a `rejected` array without aborting the stream.
- Stream `error` events clean up the temporary uploaded file via `fs.unlink(req.file.path, () => {})` and return HTTP `500` with `{ error: 'Failed to parse CSV', details: err.message }`.

## Logging

**Framework:** `console.log` only (no structured logger).

**Patterns:**
- `backend/src/server.js` logs server startup: `console.log(\`FraudNet AI backend running at http://localhost:${PORT}\`);`.
- `frontend/` has no `console` logging; user-facing status is surfaced via `statusMsg` state in `frontend/src/App.jsx`.

## Comments

**When to Comment:**
- Minimal comments are used; code is largely self-documenting.
- Template/config files retain brief inline notes (e.g., `frontend/vite.config.js`).

**JSDoc/TSDoc:**
- Not used anywhere in `frontend/` or `backend/`.

## Function Design

**Size & Structure:**
- Components in `frontend/src/components/` are small, single-purpose presentational components (50–83 lines each including styled-components definitions).
- `frontend/src/App.jsx` is a monolithic container (419 lines) holding all dashboard state, Cytoscape graph lifecycle, API calls, and layout.
- `backend/src/server.js` is a single-file Express server (132 lines) with inline route handlers.

**Parameters:**
- React components destructure props directly in the function signature: `({ label, value, onChange, placeholder })` (`frontend/src/components/CoolInput.jsx`).

**Return Values:**
- Components return JSX directly; helper callbacks use early returns for guard conditions (`if (!file) return;`, `if (!cy) return;`).

## Module Design

**Exports:**
- Components use `export default function ComponentName(...)` (`frontend/src/App.jsx`, `frontend/src/components/*.jsx`).
- Data modules use named exports: `export const MOCK_UPLOAD_RESULT = ...` and `export const MOCK_DETECTION = ...` (`frontend/src/mockData.js`).

**Barrel Files:**
- Not used. Components are imported individually from `frontend/src/components/<Name>`.

---

*Convention analysis: 2026-12-29*

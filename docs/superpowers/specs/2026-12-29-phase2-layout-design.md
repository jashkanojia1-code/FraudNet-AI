# Phase 2 Design: Application Layout, Entry Flow & Design System

**Date:** 2026-12-29
**Status:** Proposed (Awaiting Approval)
**Approach:** Approach A — State-Driven 3-Stage Shell + Tailwind v4 Design Tokens (`DESIGN.md` compliant)

---

## 1. Intent & Why

Establish a calm, matte, forensic-grade dark UI shell for **FraudNet AI** that enforces `DESIGN.md` as a hard constraint and guides users through the required 3-stage journey:

1. **Sign-In / Login Page** (`stage: 'login'`)
2. **CSV Upload & Validation Page** (`stage: 'upload'`) — includes file dropzone, schema validation report (`bad_transactions.csv` / `empty_transactions.csv`), and **"Load Sample Dataset (Mock)"** option.
3. **Dashboard & Investigation Workspace** (`stage: 'workspace'`) — persistent Left Sidebar + Top Header wrapping the 5 core sections (`Overview`, `Network Explorer`, `Fraud Patterns`, `Risk Analysis`, `Investigations`) plus quick access back to `CSV Upload`.

## 2. Hard Constraints (`DESIGN.md`)

- **Palette:** `#09090B` (`bg-canvas`), `#0C0C0E` (`bg-shell`), `#111113` (`bg-surface`), `#18181B` (`bg-elevated`), `#27272A` (`1px solid` hairline borders), `#FAFAFA` primary text, `#A1A1AA` secondary text, `#71717A` muted text.
- **Primary CTA:** Crisp `#FAFAFA` background with `#09090B` text (or muted `#3B82F6`).
- **Semantic Risk Badges:** Muted 10% tinted backgrounds with crisp `1px` borders (`#F87171`/`#7F1D1D` Critical, `#FB923C`/`#7C2D12` High, `#FACC15`/`#713F12` Medium, `#94A3B8`/`#334155` Normal).
- **Typography:** `Inter` for UI/headings (`tracking-tight`), `JetBrains Mono` with `tabular-nums` for IDs, amounts, counts, and scores.
- **Geometry & Bans:** `rounded-md` (`6px`) for cards/buttons/inputs; `rounded-full` only for `6px` status dots. Zero neon glows, purple/blue gradients, heavy `shadow-lg`, or glassmorphism.

## 3. Approaches Considered

- **Approach A (Selected):** State-driven 3-stage & 5-section shell in React + Tailwind v4 CSS tokens (`@tailwindcss/vite` wired in `vite.config.js`). Zero extra router dependencies, fast to build and refactor, 100% faithful to `DESIGN.md`.
- **Approach B (Rejected for now):** `react-router-dom` multi-route shell — adds dependency and route-guard boilerplate before backend auth exists.
- **Approach C (Rejected):** Extending `styled-components` — fights `DESIGN.md`'s Tailwind zinc/neutral token system.

## 4. Fault Isolation & Diagnostics (Per-Page Error Boundaries)

To ensure a crash in one page never takes down the whole website or hides which part failed:
- **`PageErrorBoundary` component:** Wraps the active section inside the workspace shell. If e.g. `NetworkExplorerPage` throws, the Sidebar and Header stay interactive, other sections remain accessible, and the failed panel renders a `DESIGN.md`-compliant error card showing the exact failing section name, error message, and a **Reset View** button.
- **Modular Page Files:** Each section lives in its own file under `frontend/src/pages/` (`LoginPage.jsx`, `UploadPage.jsx`, `OverviewPage.jsx`, `NetworkExplorerPage.jsx`, `FraudPatternsPage.jsx`, `RiskAnalysisPage.jsx`, `InvestigationsPage.jsx`) so stack traces pinpoint the exact page.
- **Data vs. UI Separation:** Header displays dataset mode (`Live API` vs. `Illustrative Mock`) and row counts, separating CSV/API failures from UI rendering errors.

## 5. Architecture & Files Touched

- **Preserve untouched:** `backend/src/server.js`, `sample_data/*`, root `package.json`.
- **Modify:**
  - `frontend/vite.config.js` — add `tailwindcss()` from `@tailwindcss/vite`.
  - `frontend/index.html` — set title to `FraudNet AI` and load `Inter` + `JetBrains Mono` fonts.
  - `frontend/src/index.css` — define `DESIGN.md` `@theme` tokens, dark canvas defaults, and `tabular-nums` helper.
  - `frontend/src/App.jsx` — thin orchestrator managing `stage`, `activeSection`, `investigator`, `dataset` (uploaded/mock transactions + detection results), and `PageErrorBoundary`.
- **Create:**
  - `frontend/src/components/ui/PageErrorBoundary.jsx`
  - `frontend/src/components/ui/StateViews.jsx` (EmptyState, ErrorBanner, SkeletonBlock)
  - `frontend/src/components/ui/RiskBadge.jsx`
  - `frontend/src/components/layout/Sidebar.jsx` (228px fixed desktop / collapsible mobile drawer)
  - `frontend/src/components/layout/TopHeader.jsx` (50px bar with breadcrumb, dataset status pill, Upload CSV CTA)
  - `frontend/src/components/layout/AppShell.jsx`
  - `frontend/src/pages/LoginPage.jsx`
  - `frontend/src/pages/UploadPage.jsx`
  - `frontend/src/pages/SectionPlaceholder.jsx` (temporary clean shell views for Phases 3–7 until each phase is built)

## 6. Verification Criteria

- `npm run build` (`vite build`) succeeds with zero errors.
- `npm run lint` (`oxlint`) passes with zero errors.
- Manual walkthrough: Sign-In → CSV Upload (valid `sample_transactions.csv`, `bad_transactions.csv`, `empty_transactions.csv`, and "Load Sample Dataset (Mock)") → Workspace sidebar navigation across all 5 sections + responsive mobile drawer.

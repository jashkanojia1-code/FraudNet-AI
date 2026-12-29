# Phase 2: Application Layout, Entry Flow & Design System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the dark-matte, `DESIGN.md`-compliant 3-stage application shell (`Login` → `CSV Upload` → `Workspace`) with per-page error isolation, responsive sidebar navigation, and re-themed existing UI components.

**Architecture:** State-driven 3-stage flow (`stage: 'login' | 'upload' | 'workspace'`) and 5-section workspace (`overview`, `network`, `patterns`, `risk`, `investigations`, plus `upload`) in `frontend/src/App.jsx`, backed by Tailwind v4 CSS tokens (`@tailwindcss/vite`), modular layout/UI primitives, and a `PageErrorBoundary` isolating per-page crashes. Existing starter components in `frontend/src/components/` are preserved and re-themed to `DESIGN.md` matte dark surfaces.

**Tech Stack:** React `19.3.1`, Vite `8.4.5`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), `styled-components` `6.7.0`, `lucide-react` `1.96.0`.

**Spec:** `docs/superpowers/specs/2026-12-29-phase2-layout-design.md`

## Global Constraints

- **Palette (`DESIGN.md`):** `#09090B` canvas, `#0C0C0E` shell (sidebar/header), `#111113` surface (cards/panels), `#18181B` elevated/hover, `#27272A` `1px solid` borders, `#FAFAFA` primary text, `#A1A1AA` secondary text, `#71717A` muted text.
- **Primary CTA:** `#FAFAFA` background with `#09090B` text (or muted `#3B82F6`).
- **Strict Bans:** Zero neon glows, zero purple-to-blue gradients, zero heavy `shadow-lg`, zero `backdrop-blur` glassmorphism.
- **Typography & Radius:** `Inter` UI/headings (`tracking-tight`), `JetBrains Mono` with `tabular-nums` for IDs/amounts/counts/scores; `rounded-md` (`6px`) for cards/buttons/inputs; `rounded-full` only for `6px` status dots.
- **Required States:** Minimal empty state (`empty_transactions.csv`), clear error banner (`bad_transactions.csv`), and subtle loading skeletons + existing `GhostLoader`.
- **Protected Files:** Do NOT modify `backend/src/server.js`, `sample_data/*`, or root `package.json`.

## Review Focus

- `bad_transactions.csv` uploaded on `UploadPage`: must display `ErrorAlertCard` with rejected row details without crashing or advancing automatically.
- `empty_transactions.csv` uploaded on `UploadPage`: must show a clear empty-state response (`0` transactions) without fabricating alerts.
- Backend offline during CSV Upload or Run Detection: must gracefully fall back when user clicks "Load Sample Dataset (Mock)" and clearly label `Illustrative Mock` in the header.
- Runtime error thrown inside one workspace section: `PageErrorBoundary` must catch it, keep Sidebar & TopHeader interactive, and allow switching to other sections or resetting.
- Mobile/narrow viewport (`< 768px`): sidebar collapses into a toggleable drawer without horizontal overflow.

---

### Task 1: Wire Tailwind v4 & `DESIGN.md` Theme Tokens

**Files:**
- Modify: `frontend/vite.config.js`
- Modify: `frontend/index.html`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Produces: CSS theme tokens (`--color-canvas`, `--color-shell`, `--color-surface`, `--color-elevated`, `--color-border-subtle`, `--font-sans`, `--font-mono`) and `.font-mono-tabular` utility.

- [ ] **Step 1: Register `@tailwindcss/vite` in `frontend/vite.config.js`**
  Import `tailwindcss` from `@tailwindcss/vite` and add `tailwindcss()` to `plugins` alongside `react()`.
- [ ] **Step 2: Update `frontend/index.html`**
  Set `<title>FraudNet AI — Financial Network Investigation</title>`, add Google Fonts for `Inter` (400, 500, 600, 700) and `JetBrains Mono` (400, 500, 600), and set `class="dark bg-[#09090B] text-[#FAFAFA] antialiased"` on `<body>`.
- [ ] **Step 3: Define `DESIGN.md` tokens in `frontend/src/index.css`**
  Keep `@import "tailwindcss";`, add `@theme` tokens for `canvas: #09090B`, `shell: #0C0C0E`, `surface: #111113`, `elevated: #18181B`, `border-subtle: #27272A`, `font-sans: 'Inter', system-ui, sans-serif`, `font-mono: 'JetBrains Mono', monospace`, and `.tabular-nums` defaults.
- [ ] **Step 4: Verify build**
  Run `npm run build` inside `frontend/`. Expected: exits 0 with compiled CSS.

---

### Task 2: Re-theme Existing Starter Components to `DESIGN.md`

**Files:**
- Modify: `frontend/src/components/LoginForm.jsx`
- Modify: `frontend/src/components/ErrorAlertCard.jsx`
- Modify: `frontend/src/components/CoolInput.jsx`
- Modify: `frontend/src/components/FancyButton.jsx`
- Modify: `frontend/src/components/SeverityTabs.jsx`
- Modify: `frontend/src/components/ToggleSwitch.jsx`
- Modify: `frontend/src/components/FancyCheckbox.jsx`
- Modify: `frontend/src/components/GhostLoader.jsx`

**Interfaces:**
- Preserves existing component names and prop signatures:
  - `LoginForm({ onClose, onLogin, embedded = false })`
  - `ErrorAlertCard({ heading, items })`
  - `CoolInput({ label, value, onChange, placeholder })`
  - `FancyButton({ children, onClick, disabled, type = 'button' })`
  - `SeverityTabs({ value, onChange, counts })`
  - `ToggleSwitch({ checked, onChange, label })`
  - `FancyCheckbox({ checked, onChange, label })`
  - `GhostLoader()`

- [ ] **Step 1: Re-theme `LoginForm.jsx`**
  Replace `#ffffff` / `box-shadow: 0 20px 40px` with `#111113` surface, `1px solid #27272A`, `#18181B` inputs, `#FAFAFA` primary submit button (`#09090B` text), `rounded-md` corners, and support `embedded` prop so Stage 1 renders it full-page without a modal overlay while modal usage still works.
- [ ] **Step 2: Re-theme `ErrorAlertCard.jsx`**
  Use `rgba(239, 68, 68, 0.10)` background, `1px solid #7F1D1D` border, `#F87171` text/icon, `rounded-md` (`6px`).
- [ ] **Step 3: Re-theme `CoolInput.jsx`, `FancyButton.jsx`, `SeverityTabs.jsx`, `ToggleSwitch.jsx`, `FancyCheckbox.jsx`, `GhostLoader.jsx`**
  Update all colors to `#09090B`/`#111113`/`#18181B`/`#27272A`/`#FAFAFA`/`#A1A1AA`, set `border-radius: 6px` (`rounded-md`), remove `box-shadow` and `blur` effects.
- [ ] **Step 4: Verify lint**
  Run `npm run lint` inside `frontend/`. Expected: 0 errors.

---

### Task 3: Create Shared UI Primitives (`PageErrorBoundary`, `StateViews`, `RiskBadge`)

**Files:**
- Create: `frontend/src/components/ui/PageErrorBoundary.jsx`
- Create: `frontend/src/components/ui/StateViews.jsx`
- Create: `frontend/src/components/ui/RiskBadge.jsx`

**Interfaces:**
- `PageErrorBoundary({ sectionName, resetKey, children })`: React class ErrorBoundary catching render errors per page, rendering `#111113` card with `#7F1D1D` border, exact `sectionName`, `error.message`, and Reset View button.
- `EmptyState({ icon: Icon, title, description, action })`
- `ErrorBanner({ title, message, details, onDismiss })`
- `SkeletonBlock({ className })`
- `RiskBadge({ severity })`: renders muted 10%-opacity badge (`critical`, `high`, `medium`, `normal`/`low`) per `DESIGN.md`.

- [ ] **Step 1: Implement `PageErrorBoundary.jsx`**
  Reset error state automatically when `resetKey` (active section) changes or when user clicks "Reset View".
- [ ] **Step 2: Implement `StateViews.jsx` & `RiskBadge.jsx`**
  Follow `DESIGN.md` `1px` borders, `rounded-md`, `lucide-react` `strokeWidth={1.5}`, `JetBrains Mono` for counts/IDs.
- [ ] **Step 3: Verify lint**
  Run `npm run lint` inside `frontend/`. Expected: 0 errors.

---

### Task 4: Build Stage 1 (`LoginPage`) & Stage 2 (`UploadPage`)

**Files:**
- Create: `frontend/src/pages/LoginPage.jsx`
- Create: `frontend/src/pages/UploadPage.jsx`

**Interfaces:**
- `LoginPage({ onAuthenticate })`: calls `onAuthenticate({ name, email })` on submit.
- `UploadPage({ investigator, onUploadComplete, onLoadMock })`: handles `POST http://localhost:5000/api/v1/transactions/upload`, shows `GhostLoader` + skeleton while uploading, renders `ErrorAlertCard` for `rejected_rows`, renders `EmptyState` for `accepted_count === 0`, provides "Continue to Dashboard" CTA on valid upload, and provides **"Load Sample Dataset (Mock)"** button calling `onLoadMock()`.

- [ ] **Step 1: Implement `LoginPage.jsx`**
  Centered `#09090B` canvas with FraudNet AI wordmark, `1px` `#27272A` card, and embedded `LoginForm` (no hero fluff, no gradients).
- [ ] **Step 2: Implement `UploadPage.jsx`**
  Drag-and-drop / file picker `.csv` dropzone, validation summary (`Accepted` / `Rejected` counts in `JetBrains Mono` `tabular-nums`), `ErrorAlertCard` for `bad_transactions.csv`, `EmptyState` for `empty_transactions.csv`, and "Load Sample Dataset (Mock)" fallback button.
- [ ] **Step 3: Verify lint**
  Run `npm run lint` inside `frontend/`. Expected: 0 errors.

---

### Task 5: Build Workspace Layout (`Sidebar`, `TopHeader`, `AppShell`) & Wire `App.jsx`

**Files:**
- Create: `frontend/src/components/layout/Sidebar.jsx`
- Create: `frontend/src/components/layout/TopHeader.jsx`
- Create: `frontend/src/components/layout/AppShell.jsx`
- Create: `frontend/src/pages/SectionPlaceholder.jsx`
- Modify: `frontend/src/App.jsx`

**Interfaces:**
- `Sidebar({ activeSection, onSelectSection, investigator, onSignOut, mobileOpen, onCloseMobile })`
- `TopHeader({ title, rowCount, dataMode, onOpenUpload, onRunDetection, loading, onOpenMobileMenu })`
- `AppShell({ ... })`: `228px` fixed left sidebar (`#0C0C0E`, `1px` `#27272A` right border) + `50px` top header + scrollable `#09090B` main area wrapped in `PageErrorBoundary`.
- `App.jsx`: manages `stage` (`'login' | 'upload' | 'workspace'`), `activeSection` (`'overview' | 'network' | 'patterns' | 'risk' | 'investigations'`), `investigator`, `uploadInfo`, `detection`, `dataMode` (`'live' | 'mock'`), and `loading`.

- [ ] **Step 1: Implement `Sidebar.jsx`, `TopHeader.jsx`, `AppShell.jsx`**
  Include the 5 sections (`Overview`, `Network Explorer`, `Fraud Patterns`, `Risk Analysis`, `Investigations`) plus `CSV Upload` action, `lucide-react` icons with `strokeWidth={1.5}`, and responsive mobile drawer.
- [ ] **Step 2: Implement `SectionPlaceholder.jsx` and update `App.jsx`**
  Render clean `DESIGN.md`-styled section shells (including a live preview of loaded transaction/alert counts and empty/error states) ready for Phases 3–7 to replace one-by-one.
- [ ] **Step 3: Run full build & lint**
  Run `npm run lint` and `npm run build` inside `frontend/`. Expected: both exit 0 with zero errors.

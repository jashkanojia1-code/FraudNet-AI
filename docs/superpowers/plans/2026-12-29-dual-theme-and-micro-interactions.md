# Dual-Theme Architecture, Theme-Synced Visualizations & Micro-Interactions Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the FraudNet AI frontend to support an instant, flash-free Dark / Light mode toggle via CSS custom properties, theme-synced Cytoscape / Recharts / ECharts visualizations (preserving Cytoscape pan/zoom), and restrained physics-based micro-interactions.

**Architecture:** A central `ThemeContext` toggles `.dark` on `document.documentElement`, persists in `localStorage`, and respects `prefers-color-scheme` on first load. All surface, border, text, accent, and semantic risk tokens live in `frontend/src/index.css` under `:root` (Light) and `.dark` (Dark). Cytoscape instances subscribe to `useTheme()` and call `cy.style().fromJson(...)` without remounting. GPU-accelerated CSS transitions (`cubic-bezier(0.22, 1, 0.36, 1)`) power segmented sliders, button press feedback, and inspector entry, guarded by `@media (prefers-reduced-motion: reduce)`.

**Tech Stack:** React `19.3.1`, Vite `8.4.5`, Tailwind CSS `4.3.5`, `cytoscape` `3.35.1`, `recharts` `3.11.3`, `echarts`, `styled-components` `6.7.0`, `lucide-react` `1.96.0`.

**Spec:** `DESIGN.md` (repo root)

## Global Constraints

- **No Hardcoded Dark-Only Colors:** Components must consume CSS variables (`var(--bg-canvas)`, `var(--bg-surface)`, `var(--text-primary)`, etc.) — zero inline `bg-zinc-900`, `text-white`, or hardcoded `#09090B` / `#111113` / `#27272A` / `#FAFAFA` in components/pages.
- **Cytoscape Preservation:** Never destroy/remount Cytoscape on theme toggle; update via `cy.style().fromJson(...)` while preserving `opacity: 0.25` dimming and selected cycle/node highlights.
- **Strict Bans:** Zero neon glows, zero purple-to-blue gradients, zero heavy `shadow-lg`, zero `backdrop-blur` glassmorphism, zero bouncy animations.
- **Accessibility:** All motion wrapped in `@media (prefers-reduced-motion: reduce)`.

---

### Task 1: ThemeContext, Pre-Paint Script & CSS Variable Tokens

**Files:**
- Create: `frontend/src/context/ThemeContext.jsx`
- Modify: `frontend/index.html`
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/main.jsx`

- [ ] **Step 1: Create `frontend/src/context/ThemeContext.jsx`**
  Export `ThemeProvider` and `useTheme()` returning `{ theme, setTheme, toggleTheme, isDark, palette }`, where `palette` exposes resolved hex values for the active theme (for Cytoscape, Recharts, and ECharts). Persist in `localStorage` (`fraudnet_theme_v1`), respect `window.matchMedia('(prefers-color-scheme: dark)')` on first load, and toggle `.dark` on `document.documentElement`.
- [ ] **Step 2: Add pre-paint theme script to `frontend/index.html`**
  Add a tiny synchronous `<script>` in `<head>` reading `localStorage.getItem('fraudnet_theme_v1')` / `prefers-color-scheme` and setting `document.documentElement.classList.toggle('dark', isDark)` before first paint; remove hardcoded `bg-[#09090B] text-[#FAFAFA]` from `<body>`.
- [ ] **Step 3: Define `:root` & `.dark` tokens + motion utilities in `frontend/src/index.css`**
  Define `--bg-canvas`, `--bg-shell`, `--bg-surface`, `--bg-elevated`, `--border-subtle`, `--border-hover`, `--text-primary`, `--text-secondary`, `--text-muted`, `--accent-bg`, `--accent-fg`, and `--risk-{critical,high,medium,normal}-{text,border,bg}` for both `:root` (Light) and `.dark` (Dark). Add `.motion-enter`, `.motion-press`, and `@media (prefers-reduced-motion: reduce)` rules using `cubic-bezier(0.22, 1, 0.36, 1)`.
- [ ] **Step 4: Wrap `<App />` with `<ThemeProvider>` in `frontend/src/main.jsx`**

---

### Task 2: Theme-Synced Cytoscape, Recharts & ECharts Visualizations

**Files:**
- Modify: `frontend/src/components/graph/NetworkGraph.jsx`
- Modify: `frontend/src/components/analytics/network/CommunityGraphView.jsx`
- Modify: `frontend/src/components/analytics/network/TemporalNetworkView.jsx`
- Modify: `frontend/src/components/patterns/FanInOutHubView.jsx`
- Modify: `frontend/src/components/charts/DarkTooltip.jsx`
- Modify: `frontend/src/components/charts/FraudActivityTimeline.jsx`
- Modify: `frontend/src/components/charts/RiskDistributionChart.jsx`
- Modify: `frontend/src/components/charts/PatternDistributionChart.jsx`
- Modify: `frontend/src/components/charts/RiskScoreBreakdownChart.jsx`
- Modify: `frontend/src/components/charts/SankeyFlowChart.jsx`
- Modify: `frontend/src/components/charts/AccountRiskHeatmap.jsx`
- Modify: `frontend/src/components/patterns/RapidMovementView.jsx`
- Modify: `frontend/src/components/analytics/network/CommunityDensityView.jsx`
- Modify: `frontend/src/components/analytics/behavioral/BehavioralAnalyticsTab.jsx`
- Modify: `frontend/src/components/analytics/risk/RiskIntelligenceTab.jsx`
- Modify: `frontend/src/components/analytics/model/ModelPerformanceTab.jsx`

- [ ] **Step 1: Decouple Cytoscape styling from initialization**
  In `NetworkGraph.jsx`, `CommunityGraphView.jsx`, `TemporalNetworkView.jsx`, and `FanInOutHubView.jsx`, move style array generation into a helper `getCytoscapeStyle(palette)` and add a dedicated `useEffect([palette])` calling `cyRef.current.style().fromJson(getCytoscapeStyle(palette)).update()` so toggling Dark/Light updates canvas, nodes, borders, edges, and labels without destroying or resetting pan/zoom.
- [ ] **Step 2: Sync Recharts & ECharts with `useTheme()`**
  Pass `palette.borderSubtle`, `palette.textMuted`, `palette.textPrimary`, `palette.surface`, and semantic risk colors into Recharts `<CartesianGrid/>`, `<XAxis/>`, `<YAxis/>`, `<DarkTooltip/>`, and ECharts `setOption(...)` calls.

---

### Task 3: Migrate Shell, Pages & Existing Components to CSS Variables + Micro-Interactions

**Files:**
- Modify: `frontend/src/components/layout/Sidebar.jsx`
- Modify: `frontend/src/components/layout/TopHeader.jsx`
- Modify: `frontend/src/components/layout/AppShell.jsx`
- Modify: `frontend/src/components/ui/RiskBadge.jsx`
- Modify: `frontend/src/components/ui/StateViews.jsx`
- Modify: `frontend/src/components/ui/PageErrorBoundary.jsx`
- Modify: `frontend/src/components/{LoginForm,ErrorAlertCard,CoolInput,FancyButton,SeverityTabs,ToggleSwitch,FancyCheckbox}.jsx`
- Modify: `frontend/src/components/graph/{AccountInspector,CircularCycleView}.jsx`
- Modify: `frontend/src/components/patterns/LayeringAnalysisView.jsx`
- Modify: `frontend/src/components/risk/ExplainableRiskReport.jsx`
- Modify: `frontend/src/components/investigations/AccountInvestigationModal.jsx`
- Modify: `frontend/src/components/analytics/AnalyticsFilterBar.jsx`
- Modify: `frontend/src/pages/{LoginPage,UploadPage,OverviewPage,NetworkExplorerPage,FraudPatternsPage,RiskAnalysisPage,InvestigationsPage,AdvancedAnalyticsPage,SectionPlaceholder}.jsx`

- [ ] **Step 1: Add Dark/Light Segmented Toggle & Sliding Nav Indicator to `Sidebar.jsx`**
  Anchor a compact 2-option segmented toggle (`Dark` / `Light` with sliding pill `cubic-bezier(0.22, 1, 0.36, 1)`) at the bottom of `Sidebar.jsx`, and add a crisp active-nav indicator.
- [ ] **Step 2: Add Tactile Micro-Interactions & Reduced-Motion Support**
  Add `active:scale-[0.98]` press feedback to `FancyButton.jsx` and primary CTAs, `hover:border-[var(--border-hover)]` + `hover:bg-[var(--bg-elevated)]` on interactive cards/rows, arrow nudge on secondary links, and smooth `motion-enter` (`y: 8 -> 0`, `opacity: 0 -> 1`) on `AccountInspector.jsx` and `AccountInvestigationModal.jsx`.
- [ ] **Step 3: Replace all hardcoded hex colors with CSS variables across all pages & components**
  Update `RiskBadge.jsx` to use `var(--risk-*-text)`, `var(--risk-*-border)`, `var(--risk-*-bg)`, and migrate all remaining pages/components to `var(--bg-*)`, `var(--border-*)`, and `var(--text-*)`.

---

### Task 4: Verification (Zero-Hardcoded-Color Scan, Build & Dual-Theme State Check)

- [ ] **Step 1: Scan for leftover hardcoded dark-only hex colors**
  Run PowerShell regex scan across `frontend/src/` (excluding `index.css` and `ThemeContext.jsx`) for `#09090B|0C0C0E|111113|18181B|27272A|FAFAFA|A1A1AA|71717A|bg-zinc-900|text-white`. Expected: **0 matches**.
- [ ] **Step 2: Run automated checks**
  Run `npm test`, `npm run lint`, and `npm run build` in `frontend/`. Expected: all pass with 0 errors/warnings.
- [ ] **Step 3: Verify Dark & Light states in browser**
  Verify Overview Dashboard, Alerts/Investigations Queue, Cytoscape Graph (preserving pan/zoom on toggle), Recharts/ECharts charts, and `empty_transactions.csv` / `bad_transactions.csv` states in both Dark and Light modes.

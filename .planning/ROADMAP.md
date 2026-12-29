# FraudNet AI — Frontend Roadmap

## Milestone v1: Complete Interactive Frontend

- [x] **Phase 1: Project Audit & Onboarding** — Extract, inspect, map codebase (`.planning/codebase/`), and establish planning baseline.
- [x] **Phase 2: Application Layout & Design System** — Dark navy/charcoal theme, Inter typography, responsive sidebar & header shell, Tailwind v4 verification, and modular folder structure (`data/`, `components/layout/`, `pages/`).
  - Requirements: `SHELL-01`, `SHELL-02`, `SHELL-03`, `SHELL-04`
- [x] **Phase 3: Overview Dashboard** — 5 KPI cards, Fraud Activity Timeline, Risk Distribution donut chart, and Fraud Pattern Distribution bar chart.
  - Requirements: `DASH-01`, `DASH-02`, `DASH-03`, `DASH-04`
- [x] **Phase 4: Transaction Network Explorer** — Cytoscape interactive graph with filters/search/cluster isolation, Account Details panel, Circular Transaction cycle view, and ECharts Sankey Money Flow diagram.
  - Requirements: `NET-01`, `NET-02`, `NET-03`, `NET-04`, `NET-05`
- [x] **Phase 5: Fraud Pattern Detection** — Layering multi-hop chains, Fan-In/Fan-Out hub-and-spoke view, Rapid Movement timeline/scatter plot, and Pattern Detection Summary.
  - Requirements: `PAT-01`, `PAT-02`, `PAT-03`, `PAT-04`
- [x] **Phase 6: Risk Analysis & Explainability** — Risk Score Breakdown, Account Risk Heatmap, and Explainable Risk Report distinguishing model vs. rule-based vs. investigator conclusions.
  - Requirements: `RISK-01`, `RISK-02`, `RISK-03`
- [x] **Phase 7: Investigation & Reports** — Suspicious accounts/transactions/networks tables, case status workflow, account investigation view, and CSV/PDF report export.
  - Requirements: `INV-01`, `INV-02`, `INV-03`
- [x] **Phase 8: Testing & Integration** — End-to-end interaction verification, responsiveness checks, `vite build` & `oxlint` validation, and backend API integration readiness (live detection endpoint pending backend completion).

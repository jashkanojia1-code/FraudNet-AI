# FraudNet AI — Frontend Dashboard

React + Vite + Tailwind CSS investigation dashboard for exploring uploaded transaction networks, detected patterns, explainable account risk scores, and analytics.

## Tech Stack

- **UI & Build:** React 19, Vite 8, Tailwind CSS 4, `lucide-react`, `styled-components`
- **Visualizations:** Cytoscape (interactive network graph), Recharts, ECharts
- **Linting & Tests:** `oxlint`, Node built-in test runner (`node --test`)

## Folder Structure

```text
frontend/
├── public/                     # Favicon, SVG icons & brand logo
├── src/
│   ├── components/
│   │   ├── analytics/          # Behavioral, model, risk & network intelligence tabs
│   │   ├── charts/             # Heatmap, timeline, Sankey, pattern & risk charts
│   │   ├── graph/              # Cytoscape NetworkGraph, CircularCycleView, AccountInspector
│   │   ├── investigations/     # AccountInvestigationModal
│   │   ├── layout/             # AppShell, Sidebar, TopHeader
│   │   ├── patterns/           # Fan-in/out hub, layering & rapid movement views
│   │   ├── risk/               # ExplainableRiskReport
│   │   └── ui/                 # BrandLogo, PageErrorBoundary, RiskBadge, StateViews
│   ├── context/                # ThemeContext & dual-theme palettes
│   ├── data/                   # Auth store, graph/metric/pattern/risk builders, reportExporter
│   ├── pages/                  # Login, Upload, Overview, Network Explorer, Fraud Patterns,
│   │                           # Risk Analysis, Investigations, Advanced Analytics
│   ├── App.jsx
│   └── main.jsx
├── tests/
│   └── dataBuilders.test.js    # Unit tests for dashboard data builders
├── package.json
└── vite.config.js
```

## Workspace Views

From [src/data/navigation.js](src/data/navigation.js):

1. **Overview** — KPI summary, risk distribution, activity timeline, and pattern mix
2. **Network Explorer** — Interactive Cytoscape graph, cycle view, and account inspector
3. **Fraud Patterns** — Dedicated views for fan-in/fan-out hubs, layering chains, and rapid movement
4. **Risk Analysis** — Score breakdown, heatmap, and explainable risk reports
5. **Investigations** — Account triage modal and exportable investigation reports
6. **Advanced Analytics** — Centrality, community detection, temporal analysis, behavioral signals, and model metrics

## Screenshots

| Overview | Fraud Patterns |
| :---: | :---: |
| ![Overview](../docs/screenshots/overview.png) | ![Fraud Patterns](../docs/screenshots/fraud-patterns.png) |

| Network Explorer | Risk Analysis |
| :---: | :---: |
| ![Network Explorer](../docs/screenshots/network-explorer.png) | ![Risk Analysis](../docs/screenshots/risk-analysis.png) |

![Investigations Case Dossier](../docs/screenshots/investigations.png)

## Setup & Run

```powershell
cd frontend
npm install
npm run dev       # http://localhost:5173
```

Other scripts:

```powershell
npm run build     # Production build -> dist/
npm run preview   # Preview production build
npm run lint      # Run oxlint
npm test          # Run tests/dataBuilders.test.js
```

## Backend Connection & Demo Auth

- **API Base URL:** `http://localhost:5000/api/v1` (configured in `src/App.jsx` and `src/pages/UploadPage.jsx`). Start the Express backend first for live CSV uploads and detection; if the backend is offline, `UploadPage` offers an illustrative sample dataset fallback.
- **Demo Login:** Local `localStorage`-backed authentication is seeded in [src/data/authStore.js](src/data/authStore.js) for hackathon demos (not production security).
- **Contract Reference:** [docs/FRONTEND-BACKEND-CONTRACT.md](../docs/FRONTEND-BACKEND-CONTRACT.md).

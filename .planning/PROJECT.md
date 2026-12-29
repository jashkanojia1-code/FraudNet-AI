# FraudNet AI

## What This Is

FraudNet AI is an AI-powered financial fraud detection platform focused on transaction network analysis. It transforms financial transaction records into an interactive network graph, analyzes account relationships, detects suspicious transaction patterns (circular transactions, layering, rapid movement of funds, and fan-in/fan-out), identifies potentially coordinated money mule networks, and presents explainable risk assessments for human investigators.

## Core Value

Make complex financial transaction networks understandable at a glance so investigators can identify, explore, and document potentially suspicious activity — clearly distinguishing detected patterns, model-generated risk, and confirmed fraud.

## Target Users

- Financial fraud investigators and compliance analysts reviewing suspicious transaction networks.

## Current Codebase State (Brownfield Baseline)

- **Backend (`backend/src/server.js`):** Express 5.3.0 server on port 5000 with `GET /api/v1/health`, `POST /api/v1/transactions/upload` (CSV parsing & schema validation), `GET /api/v1/transactions`, and a stubbed `POST /api/v1/detection/run` returning empty arrays.
- **Frontend (`frontend/`):** React 19.3.1 + Vite 8.4.5 + Tailwind CSS 4.3.5 + `styled-components` 6.7.0 + `cytoscape` 3.35.1 + `recharts` 3.11.3 + `lucide-react` 1.96.0. Currently a single-page light-themed prototype in `frontend/src/App.jsx` with `frontend/src/mockData.js` fallback.
- **Boundary:** Frontend development must preserve teammates' backend (`backend/`) and sample datasets (`sample_data/`) without breaking existing API contracts.

## Design & Technical Direction

- **Theme:** Dark-themed financial intelligence & fraud investigation interface (dark navy/charcoal surfaces, cyan primary accent, muted blue secondary, red/amber/green/deep-red risk semantics, Inter/Geist typography).
- **Visualizations:** Cytoscape.js for the primary interactive transaction network, Apache ECharts (`echarts`) for Sankey money flow, heatmaps, and advanced time-series/scatter analytics, and Recharts for lightweight dashboard charts.
- **Data Architecture:** Clean separation between raw transactions, account stats, detected patterns, model predictions/explanations, risk scores, and investigation findings — using clearly labelled illustrative mock data until live backend detection is ready.

# FraudNet-AI

Built for our Intra Club Hackathon. FraudNet-AI takes transaction CSVs, checks and cleans the data, builds a directed transaction multigraph, detects suspicious patterns, scores accounts with explainable evidence, and displays everything in an investigation dashboard for human review.

It flags suspicious activity for human review — it does not prove that an account or person committed fraud.

## What's in the repo

- `backend/` - Node.js + Express API (CSV upload, validation, analytics, and Python pipeline bridge)
- `frontend/` - React + Vite + Tailwind + Cytoscape + Recharts + ECharts investigation dashboard
- `intelligence/graph_engine/` - NetworkX `MultiDiGraph` builder, account features, and bounded pattern detectors (`fan_in`, `fan_out`, `cycle`, `layering`, `rapid_forwarding`)
- `intelligence/ml_engine/` - Feature engineering, optional Isolation Forest anomaly scoring, evaluation, and synthetic benchmark
- `intelligence/pipeline.py` - Single stdin/stdout JSON runner chaining M2 graph detection -> connected network clustering -> M3 ML/risk scoring -> UI-ready alerts
- `risk_engine/` - Deterministic + hybrid risk scorer, explanations, and CLI runner
- `security/` - Input integrity, bounded graph guards, prompt-injection isolation, and audit helpers
- `sample-data/` - Clean synthetic CSV fixtures (`sample_transactions.csv`, `bad_transactions.csv`, `empty_transactions.csv`)
- `data/synthetic_benchmark/` - Synthetic train/test benchmark files and evaluation report
- `docs/` - Data schema, API contract, methodology, and Q&A notes
- `tests/` - Python pytest suite for M2 graph engine and M3 ML/risk/security modules

## Prerequisites

- **Node.js 20+**
- **Python 3.10+**

## Setup

### 1. Python dependencies (graph + ML + tests)

```powershell
python -m pip install -r requirements.txt
```

### 2. Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
cd ..
```

### 3. Frontend

```powershell
cd frontend
npm install
cd ..
```

## Running the full app locally

Open two terminals in the project root:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```powershell
cd backend
npm start
```

**Terminal 2 — Frontend UI (`http://localhost:5173`)**
```powershell
cd frontend
npm run dev
```

Sign in on the demo login screen, upload `sample-data/sample_transactions.csv`, and explore the Overview, Network Explorer, Fraud Patterns, Risk Analysis, Advanced Analytics, and Investigations pages.

## Running all tests

```powershell
# Backend API + live M2/M3 pipeline end-to-end test
npm --prefix backend test

# Frontend data builder tests + production build
npm --prefix frontend test
npm --prefix frontend run build

# Python graph, ML, risk, and security test suites
python -m pytest
```

## Main API routes (`http://localhost:5000`)

- `GET /`, `GET /status`, `GET /api/v1/health` - server status and loaded transaction count
- `POST /api/v1/transactions/upload` - upload and validate a CSV (form-data key: `file`)
- `GET /api/v1/transactions` - normalized transactions sorted chronologically
- `POST /api/v1/detection/run` - runs `intelligence/pipeline.py` (M2 + M3) on unlabeled transactions and returns `summary`, `networks`, `alerts`, and `account_risks`
- `GET /api/v1/detection/latest` - latest detection result
- `GET /api/v1/analytics/summary` - counts and total volume per currency

If `PYTHON_BIN` is needed (for example, inside a virtual environment), set it in `backend/.env`:
```env
PYTHON_BIN=.venv\Scripts\python.exe
```

## Data and privacy

All files in `sample-data/` and `data/synthetic_benchmark/` are 100% synthetic and contain no real customer or banking data. Ground-truth `label` columns are stripped before graph/ML processing.

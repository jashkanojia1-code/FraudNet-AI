# FraudNet AI

**Explainable, graph-based transaction network analysis and risk scoring for flagging suspicious money-flow patterns.**

Single-transaction threshold rules miss coordinated fraud rings—where money fans into mule hubs, cycles back to its origin, or hops through intermediaries within minutes. **FraudNet AI** turns raw transaction CSVs into directed multigraphs, detects 5 bounded money-flow typologies, scores every account with explainable evidence and optional unsupervised ML, and surfaces everything inside an interactive investigation dashboard.

**Tech Stack:** `React 19` · `Vite 8` · `Tailwind CSS 4` · `Cytoscape` · `Recharts` · `ECharts` · `Node.js 20+` · `Express 5` · `Python 3.10+` · `NetworkX` · `pandas` · `scikit-learn`

---

## Dashboard Preview

*Captured live against a 100-row synthetic transaction dataset (107 accounts, 8 detected networks, 30 pattern alerts).*

| Overview | Network Explorer |
| :---: | :---: |
| ![Overview Dashboard](docs/screenshots/overview.png) | ![Network Explorer](docs/screenshots/network-explorer.png) |
| KPIs, activity timeline, risk tier donut & pattern distribution | Interactive Cytoscape multigraph highlighting mule clusters |

| Risk Analysis | Case Dossier (Investigations) |
| :---: | :---: |
| ![Risk Analysis Heatmap](docs/screenshots/risk-analysis.png) | ![Investigations Case Dossier](docs/screenshots/investigations.png) |
| Account risk heatmap across circularity, layering, velocity & fan signals | Transaction-level proof, status triage & CSV report export |

> Full pattern table view (`fraud-patterns.png`) is featured in [frontend/README.md](frontend/README.md).

---

## Project Pipeline

```mermaid
flowchart TD
    A["CSV Upload (React UI / POST)"] --> B["Express Ingestion & Validation (BOM, schema, UTC, dedup)"]
    B -->|"Valid txs"| C["In-Memory Store (memoryStore.js)"]
    C --> D["Label Stripping (stripLabels)"]
    D --> E["Python Bridge (intelligence/pipeline.py)"]
    E --> F["Graph Engine (MultiDiGraph + bounded detectors + clusters)"]
    E --> G["Feature Engineering (34 unlabeled features + FIFO pass-through)"]
    G --> H["Optional Isolation Forest (>= 15 accounts)"]
    F --> I["Hybrid Risk Scorer & Mitigation (0.80 deterministic + 0.20 ML)"]
    H --> I
    I --> J["Pattern Alignment & Explanations (summary, networks, alerts, account_risks)"]
    J --> K["React Investigation Dashboard (6 workspace views)"]
```

1. **Ingest & Validate** — Express parses `.csv` uploads, strips UTF-8 BOM, enforces required columns, UTC timestamps, `amount > 0`, and unique `transaction_id` values while logging invalid rows without crashing.
2. **Strip Labels & Bridge** — Any evaluation `label` column is stripped before Express invokes `python -m intelligence.pipeline` via `stdin`/`stdout` JSON.
3. **Graph Detection** — Builds a NetworkX `MultiDiGraph` (preserving parallel transfers), runs 5 bounded pattern detectors (`fan_in`, `fan_out`, `cycle`, `layering`, `rapid_forwarding`), and groups overlapping accounts into connected components (`NET_1`, `NET_2`, ...).
4. **Features, ML & Risk Scoring** — Computes 34 unlabeled features with multi-currency guards and chronological FIFO pass-through, fits an optional `IsolationForest`, blends `0.80` deterministic + `0.20` ML under safety invariants, and attenuates steady merchants and payroll aggregators.
5. **Investigate** — Maps canonical pattern names (`cycle` → `circular_transaction`, `rapid_forwarding` → `rapid_movement`) and renders evidence, graphs, heatmaps, and exportable reports in the React UI.

---

## Folder Structure

```text
fraudnet-ai/
├── backend/         # Node.js + Express REST API, CSV ingestion & Python bridge -> backend/README.md
├── frontend/        # React + Vite + Tailwind investigation dashboard -> frontend/README.md
├── intelligence/    # Contracts, unified pipeline, graph engine & ML engine -> intelligence/README.md
├── risk_engine/     # Deterministic/hybrid scoring, explanations & CLI -> risk_engine/README.md
├── security/        # Ingestion, integrity, graph/API, prompt & audit guards -> security/README.md
├── sample-data/     # Synthetic CSV fixtures (sample, bad, empty)
├── data/            # Synthetic train/test benchmark data & evaluation report
├── docs/            # REST/UI/team contracts, dataset rules, methodology & screenshots
└── tests/           # Pytest suite (graph, ML, risk scoring & security)
```

| Module | Guide | Key Responsibility |
| :--- | :--- | :--- |
| `backend/` | [backend/README.md](backend/README.md) | REST API, CSV validation, in-memory store, Python subprocess bridge |
| `frontend/` | [frontend/README.md](frontend/README.md) | 6-view investigation UI (Cytoscape, Recharts, ECharts) |
| `intelligence/` | [intelligence/README.md](intelligence/README.md) | `pipeline.py`, `contracts.py`, graph detectors, 34-feature ML |
| `risk_engine/` | [risk_engine/README.md](risk_engine/README.md) | `[0, 100]` scoring, hard-negative mitigation, explanations, CLI |
| `security/` | [security/README.md](security/README.md) | Standalone tested upload, SHA-256, rate/graph, prompt & audit guards |

---

## Quick Start

**Prerequisites:** Node.js 20+, Python 3.10+

### 1. Install Dependencies

**Windows (PowerShell):**
```powershell
python -m pip install -r requirements.txt
npm --prefix backend install
npm --prefix frontend install
Copy-Item backend\.env.example backend\.env
```

**macOS / Linux:**
```bash
python3 -m pip install -r requirements.txt
npm --prefix backend install
npm --prefix frontend install
cp backend/.env.example backend/.env
```

### 2. Run Locally (two terminals)

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm --prefix backend start

# Terminal 2 — Frontend Dashboard (http://localhost:5173)
npm --prefix frontend run dev
```

Sign in on the demo login screen (seeded in [frontend/src/data/authStore.js](frontend/src/data/authStore.js)), upload [sample-data/sample_transactions.csv](sample-data/sample_transactions.csv), and explore the dashboard.

### 3. Run All Tests

```bash
npm --prefix backend test        # Express API + live detection pipeline E2E
npm --prefix frontend test       # Data builder unit tests
npm --prefix frontend run build  # Production Vite build
python -m pytest                 # Graph, ML, risk scoring & security suites
```

---

## Synthetic Benchmark Snapshot

All metrics below are **100% synthetic** ([evaluation_report.json](data/synthetic_benchmark/evaluation_report.json)), evaluated on a chronological split (`T_train`: `614` txs / `214` accounts → `T_test`: `786` txs / `273` disjoint accounts, `25` suspicious = `9.16%`, `10` hard-negative merchants & payrolls). Minimum test matrix: **`10 / 10` passed**.

| Model Variant | Cutoff | Precision | Recall | F1 | PR-AUC | Hard-Neg FPs (`/10`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Naive Degree Baseline | `40.0` | `0.0510` | `0.2000` | `0.0813` | `0.1084` | **10 / 10** |
| Isolation Forest Alone | `60.0` | `0.4000` | `0.3200` | `0.3556` | `0.5627` | **7 / 10** |
| Deterministic Risk Engine | `40.0` | `1.0000` | `1.0000` | `1.0000` | `1.0000` | **0 / 10** |
| Hybrid Engine (`MEDIUM+`) | `40.0` | `1.0000` | `1.0000` | `1.0000` | `1.0000` | **0 / 10** |

> Perfect `1.00` scores validate deterministic logic and merchant controls on simulated synthetic detections—they do **not** represent real-world banking accuracy.

---

## Documentation (`docs/`)

| Document | Purpose |
| :--- | :--- |
| [docs/api-contract.md](docs/api-contract.md) | Express REST API v1 endpoints & schemas |
| [docs/FRONTEND-BACKEND-CONTRACT.md](docs/FRONTEND-BACKEND-CONTRACT.md) | JSON payloads & pattern/severity enums consumed by React UI |
| [docs/contracts_for_team.md](docs/contracts_for_team.md) | Python module interfaces, `account_risk` schema & security wiring |
| [docs/dataset.md](docs/dataset.md) | Canonical CSV schema, validation rules & `sample-data/` fixtures |
| [docs/methodology.md](docs/methodology.md) | Feature engineering, scoring equations, evaluation & security details |

---

## Data & Privacy

All datasets in `sample-data/` and `data/synthetic_benchmark/` are 100% synthetic with no real customer or banking PII. Any ground-truth `label` column is automatically stripped before graph construction, feature engineering, and risk scoring.

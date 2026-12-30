# FraudNet AI

**Explainable, graph-based transaction network analysis and risk scoring for flagging suspicious money-flow patterns.**

Built for our Intra Club Hackathon, **FraudNet AI** ingests transaction CSVs, validates and normalizes records, constructs a directed transaction multigraph, detects bounded structural patterns (`fan_in`, `fan_out`, `cycle`, `layering`, `rapid_forwarding`), scores accounts with explainable evidence and optional unsupervised ML, and surfaces results in an interactive React investigation dashboard.

> **Scope & Claim Boundary:** FraudNet AI flags suspicious activity for **human investigator review**. It does **not** prove fraud or criminal intent, and unsupervised anomaly scores are **not** calibrated fraud probabilities.

---

## Project Pipeline

```mermaid
flowchart TD
    A["CSV Upload (React UI / POST)"] --> B["Express Ingestion & Validation (BOM, schema, UTC, dedup)"]
    B -->|"Valid txs"| C["In-Memory Store (memoryStore.js)"]
    C --> D["Label Stripping (stripLabels)"]
    D --> E["Python Bridge (intelligence/pipeline.py)"]
    E --> F["M2 Graph Engine (MultiDiGraph + bounded detectors + clusters)"]
    E --> G["M3 Feature Engineering (34 unlabeled features + FIFO pass-through)"]
    G --> H["Optional Isolation Forest (>= 15 accounts)"]
    F --> I["Hybrid Risk Scorer & Mitigation (0.80 deterministic + 0.20 ML)"]
    H --> I
    I --> J["Pattern Alignment & Explanations (summary, networks, alerts, account_risks)"]
    J --> K["React Investigation Dashboard (6 workspace views)"]
```

1. **Ingest & Validate** — Express parses `.csv` uploads, strips UTF-8 BOM, enforces required columns, UTC timestamps, `amount > 0`, and unique `transaction_id` values while logging invalid rows without crashing.
2. **Strip Labels & Bridge** — Any evaluation `label` column is stripped before Express invokes `python -m intelligence.pipeline` via `stdin`/`stdout` JSON.
3. **Graph Detection (M2)** — Builds a NetworkX `MultiDiGraph` (preserving parallel transfers), runs 5 bounded pattern detectors, and groups overlapping accounts into connected components (`NET_1`, `NET_2`, ...).
4. **Features, ML & Risk Scoring (M3)** — Computes 34 unlabeled features with multi-currency guards and chronological FIFO pass-through, fits an optional `IsolationForest`, blends `0.80` deterministic + `0.20` ML under safety invariants, and attenuates steady merchants and payroll aggregators.
5. **Investigate** — Maps canonical pattern names (`cycle` → `circular_transaction`, `rapid_forwarding` → `rapid_movement`) and renders evidence, graphs, and reports in the React UI.

---

## Folder Structure

```text
fraudnet-ai/
├── backend/         # Node.js + Express REST API, CSV ingestion & Python bridge -> backend/README.md
├── frontend/        # React + Vite + Tailwind investigation dashboard -> frontend/README.md
├── intelligence/    # Contracts, unified pipeline, M2 graph engine & M3 ML -> intelligence/README.md
├── risk_engine/     # Deterministic/hybrid scoring, explanations & CLI -> risk_engine/README.md
├── security/        # Ingestion, integrity, graph/API, prompt & audit guards -> security/README.md
├── sample-data/     # Synthetic CSV fixtures (sample, bad, empty)
├── data/            # Synthetic train/test benchmark data & evaluation report
├── docs/            # REST/UI/team contracts, dataset rules & methodology
└── tests/           # Pytest suite (M2 graph + M3 ML/risk/security)
```

| Module | Guide | Key Responsibility |
| :--- | :--- | :--- |
| `backend/` | [backend/README.md](backend/README.md) | REST API, CSV validation, in-memory store, Python subprocess bridge |
| `frontend/` | [frontend/README.md](frontend/README.md) | 6-view investigation UI (Cytoscape, Recharts, ECharts) |
| `intelligence/` | [intelligence/README.md](intelligence/README.md) | `pipeline.py`, `contracts.py`, M2 graph detectors, M3 34-feature ML |
| `risk_engine/` | [risk_engine/README.md](risk_engine/README.md) | `[0, 100]` scoring, hard-negative mitigation, explanations, CLI |
| `security/` | [security/README.md](security/README.md) | Standalone tested upload, SHA-256, rate/graph, prompt & audit guards |

---

## Quick Start

**Prerequisites:** Node.js 20+, Python 3.10+

```powershell
# 1. Install dependencies
python -m pip install -r requirements.txt
npm --prefix backend install
npm --prefix frontend install
Copy-Item backend\.env.example backend\.env

# 2. Start Backend (Terminal 1 -> http://localhost:5000)
npm --prefix backend start

# 3. Start Frontend (Terminal 2 -> http://localhost:5173)
npm --prefix frontend run dev
```

Sign in on the demo login screen (seeded in [frontend/src/data/authStore.js](frontend/src/data/authStore.js)), upload [sample-data/sample_transactions.csv](sample-data/sample_transactions.csv), and explore the dashboard.

### Run All Tests

```powershell
npm --prefix backend test        # Express API + live M2/M3 pipeline E2E
npm --prefix frontend test       # Data builder unit tests
npm --prefix frontend run build  # Production Vite build
python -m pytest                 # M2 graph + M3 ML/risk/security suites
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

## Key Limitations & Privacy

- **Synthetic data only:** No real customer or banking PII exists anywhere in `sample-data/` or `data/synthetic_benchmark/`. Ground-truth `label` columns are stripped before analysis.
- **Decision support only:** High/medium alerts prioritize human review; they do not establish guilt.
- **Multi-currency safety:** Without `fx_rates`, mixed currencies are never summed and pass-through runs strictly per currency.
- **In-memory API state:** Restarting the Express server clears the loaded dataset and cached detection result.

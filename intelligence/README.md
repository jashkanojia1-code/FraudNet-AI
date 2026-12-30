# FraudNet AI — Intelligence Engine

Core Python package combining canonical data contracts (`contracts.py`), the unified detection pipeline (`pipeline.py`), the **M2 Graph Engine** (`graph_engine/`), and the **M3 ML & Evaluation Engine** (`ml_engine/`).

## Folder Structure

```text
intelligence/
├── contracts.py                  # Canonical validation, UTC sorting, FX guard & anti-leakage checks
├── pipeline.py                   # Unified M2 -> M3 -> UI JSON runner (stdin/stdout)
├── graph_engine/                 # Member 2: Graph construction & pattern detection
│   ├── graph_builder.py          # NetworkX MultiDiGraph builder
│   ├── graph_features.py         # Transaction prep & account-level graph features
│   └── pattern_detection.py      # Bounded detectors returning PatternEvidence
└── ml_engine/                    # Member 3: Feature engineering, anomaly model & benchmark
    ├── anomaly_model.py          # StandardScaler + IsolationForest wrapper
    ├── evaluation.py             # Minimum matrix & chronological split benchmark
    ├── feature_engineering.py    # 34 unlabeled features & FIFO pass-through matching
    └── synthetic_benchmark.py    # Disjoint T_train / T_test synthetic generator
```

## Unified Pipeline (`pipeline.py`)

Invoked by the Express backend (or directly from the CLI):

```powershell
# Reads {"transactions": [...], "use_ml": true} from stdin, prints JSON to stdout
python -m intelligence.pipeline
```

Execution flow:
1. Strips ground-truth `label` fields.
2. Calls `build_graph()` + `detect_patterns()` (`graph_engine/`).
3. Groups overlapping evidence into connected account clusters (`NET_1`, `NET_2`, ... via `nx.connected_components`).
4. Invokes `risk_engine.cli.run_scoring_pipeline()` for feature extraction, optional Isolation Forest scoring, and risk aggregation.
5. Maps canonical pattern names to UI alert names (`cycle` → `circular_transaction`, `rapid_forwarding` → `rapid_movement`).

## M2 Graph Engine (`graph_engine/`)

- **`build_graph(transactions)`** creates an `nx.MultiDiGraph` so repeated transfers between the same two accounts stay distinct edges carrying `transaction_id`, `amount`, and `timestamp`.
- **`detect_patterns(graph, transactions)`** returns bounded `PatternEvidence` records (`max_evidence = 500`):

| Pattern | Default Bounds (`DEFAULT_CONFIG`) |
| :--- | :--- |
| `fan_in` | `>= 5` distinct senders within `1h` |
| `fan_out` | `>= 5` distinct recipients within `1h` |
| `cycle` | Chronological cycle, length `3–4`, within `72h` |
| `layering` | `3–4` hops within `48h`, amount ratio `0.8–1.05` |
| `rapid_forwarding` | `>= 80%` forwarded within `30m` |

## M3 ML Engine (`ml_engine/`) & Data Hygiene

- **Zero-leakage & multi-currency safety** (`contracts.py`):
  - Reserved label columns are stripped before feature engineering and enforced via `assert_no_label_leakage()`.
  - Timestamps are parsed in UTC nanoseconds and sorted by `(timestamp, transaction_id)`.
  - Without `fx_rates`, dissimilar currencies are **never** summed (`amount_base = NaN`), and pass-through matching runs independently per `(account_id, currency)`.
- **34 unlabeled account features** (`feature_engineering.py`):
  - Separate raw transaction counts vs. distinct counterparty counts, diversity, and concentration.
  - `O(N)` two-pointer rolling `1h` / `24h` burst windows.
  - Chronological FIFO inflow → outflow pass-through (`4h` rapid window, `24h` matching horizon), net retention ratio, and amount/interarrival CVs.
- **Optional `IsolationForestAnomalyModel`** (`anomaly_model.py`):
  - `StandardScaler` + `IsolationForest(n_estimators=200, contamination=0.08, random_state=42)` (fits when `>= 15` accounts exist; falls back cleanly otherwise).
  - Negated `decision_function` mapped via training-frozen logistic scaling so `anomaly_score == 50.0` aligns with the contamination boundary (`is_calibrated_probability = False`).

## Testing & Deep-Dive Docs

```powershell
python -m pytest tests/test_graph.py tests/test_feature_engineering.py tests/test_anomaly_model.py tests/test_evaluation.py tests/test_contracts_and_edge_cases.py
```

Full details: [docs/methodology.md](../docs/methodology.md) and [docs/contracts_for_team.md](../docs/contracts_for_team.md).

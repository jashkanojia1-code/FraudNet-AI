# FraudNet AI — Risk Scoring, Feature Engineering & Evaluation Methodology (Member 3)

> **Scope & Claim Boundary**: FraudNet AI flags suspicious transaction network activity for **human investigator review**. It does **not** prove fraud, guilt, or illegal intent, and unsupervised anomaly scores are **not** calibrated fraud probabilities.

---

## 1. Architecture Overview (Member 3 Modules)

| Module | Purpose | Key Symbol(s) |
| :--- | :--- | :--- |
| [contracts.py](../intelligence/contracts.py) | Canonical schema validation, `bank_id:account_id` normalization, UTC sorting, FX multi-currency guard, and strict label-leakage separation | `normalize_transactions`, `assert_no_label_leakage`, `extract_ground_truth_labels`, `normalize_evidence_list` |
| [feature_engineering.py](../intelligence/ml_engine/feature_engineering.py) (re-exported at [feature_engineering.py](../feature_engineering.py)) | Account-level counterparty, sliding time-window, and chronological FIFO pass-through features | `extract_account_features`, `build_feature_table`, `select_model_features`, `MODEL_FEATURE_COLUMNS` |
| [anomaly_model.py](../intelligence/ml_engine/anomaly_model.py) | Optional unsupervised `IsolationForest` pipeline with training-frozen scaling and explicit score-direction normalization | `IsolationForestAnomalyModel`, `IsolationForestConfig` |
| [scorer.py](../risk_engine/scorer.py) & [explainer.py](../risk_engine/explainer.py) | Bounded `[0, 100]` deterministic & hybrid scoring, merchant/payroll hard-negative mitigation, and investigator explanations | `score_accounts`, `assign_risk_band`, `RiskConfig`, `build_detection_response_payload` |
| [evaluation.py](../intelligence/ml_engine/evaluation.py) (re-exported at [evaluation.py](../evaluation.py)) | Minimum Test Matrix verifier + disjoint time-split synthetic ground-truth evaluator | `evaluate_minimum_test_matrix`, `run_time_aware_benchmark`, `evaluate_predictions` |

---

## 2. Data Hygiene, Currency Safety & Zero-Leakage Guarantees

1. **UTC Normalization & Chronological Ordering**
   All ISO timestamps are parsed in UTC (`format="ISO8601", utc=True`) with explicit nanosecond precision (`.dt.as_unit("ns")`) and deterministically sorted by `(timestamp, transaction_id)` before any sliding-window or pass-through pairing.
2. **Repeated Transfers vs. Duplicate IDs**
   Multiple transfers between the same `(source_account, destination_account)` pair are preserved whenever `transaction_id` differs. Exact duplicate `transaction_id` records are deduplicated (`keep="first"`).
3. **Multi-Currency Guard (Never Sum Dissimilar Currencies)**
   - When `fx_rates` is supplied, every present currency is validated against finite positive FX multipliers and converted into `amount_base` in `base_currency`.
   - When multiple currencies exist **without** `fx_rates`:
     - `on_mixed_currency="error"` raises `CurrencyConversionError`.
     - `on_mixed_currency="per_currency"` (default) sets `amount_base = NaN`, suppresses cross-currency sum totals (`total_inflow_amount`, `total_outflow_amount`, `net_flow_amount`, `avg_in_amount`, `avg_out_amount` = `NaN` for multi-currency accounts), and computes dimensionless flow ratios (`rapid_pass_through_*`, `net_retention_ratio`, `out_in_amount_symmetry`, CVs) **independently per currency** so e.g. `100 USD` outgoing is never matched against `10,000 INR` incoming.
4. **Strict Label Separation & Anti-Leakage**
   - `RESERVED_LABEL_COLUMNS` (`label`, `tx_label`, `transaction_label`, `account_label`, `is_fraud`, `fraud`, `ground_truth`, `target`, `y`, etc.) are stripped inside `normalize_transactions()` prior to feature extraction.
   - `assert_no_label_leakage()` runs at `extract_account_features()`, `select_model_features()`, `IsolationForestAnomalyModel.fit()`, `IsolationForestAnomalyModel.score_features()`, and `score_accounts()`.
   - `extract_ground_truth_labels(..., level="account" | "transaction")` refuses to mix transaction-level and account-level ground-truth labels.

---

## 3. Feature Engineering (`34` Unlabeled ML Features)

Account features are computed without any label columns or raw un-normalized cross-currency sums:

- **Distinct Counterparties vs. Raw Transaction Counts**: Tracks `in_tx_count`, `out_tx_count`, `total_tx_count` separately from `unique_in_counterparties`, `unique_out_counterparties`, `unique_total_counterparties`, counterparty diversity (`unique / tx_count`), top-1 counterparty concentration, and `bidirectional_counterparty_ratio`.
- **Rolling Time Windows (`O(N)` Two-Pointer)**: Computes `max_in_tx_1h`, `max_out_tx_1h`, `max_unique_in_1h`, `max_unique_out_1h`, `max_in_tx_24h`, `max_out_tx_24h`, and 1-hour burst concentrations (`max_tx_1h / total_side_tx`).
- **Chronological FIFO Rapid Pass-Through (Not Account-Mean Holding Time)**:
  Within each `(account_id, currency)` slice, outgoing transfers are matched chronologically against preceding unconsumed inflows inside a `24h` horizon (`matching_horizon_seconds = 86400`), measuring:
  - `rapid_pass_through_inflow_ratio`: share of inflow forwarded within `4h` (`rapid_forward_window_seconds = 14400`).
  - `rapid_pass_through_outflow_ratio`: share of outflow funded by inflows from the preceding `4h`.
  - `rapid_pass_through_min_ratio`: `min(inflow_ratio, outflow_ratio)`.
  - `rapid_forwarding_speed`: $\frac{1}{1 + \text{median\_delay\_hours}}$ for matched rapid pairs (`0.0` when none).
  - `net_retention_ratio`: $|I - O| / \max(I, O)$ (`~0.0` for pass-through mules; high for merchants retaining revenue).

---

## 4. Explainable Deterministic & Hybrid Risk Scoring

`score_accounts(features, evidence)` produces bounded scores in **`[0.0, 100.0]`** mapped to three action bands:
- **LOW** (`[0.0, 40.0)`): routine or mitigated behavior.
- **MEDIUM** (`[40.0, 70.0)`): single structural pattern or suspicious corridor — flag for investigator review.
- **HIGH** (`[70.0, 100.0]`): multi-pattern corroboration (e.g., `fan_in` + `rapid_forwarding`, `layering` + `rapid_forwarding`, or strong `cycle` + rapid pass-through) — priority triage.

### 4.1 Deterministic Baseline (`0–100`)

$$\text{deterministic\_score} = \min\big(100,\; S_{\text{evidence}} + S_{\text{behavioral}}\big)$$

1. **Graph Pattern Evidence ($S_{\text{evidence}} \in [0, 75]$)**:
   Base weights by pattern type (`cycle=48`, `layering=45`, `rapid_forwarding=40`, `fan_in=42`, `fan_out=40`), scaled by `effective_severity` (`max_sev + min(0.12, 0.04*(count-1))`). Secondary distinct patterns decay by `0.55x`, plus a corroboration bonus (`+7` per extra distinct pattern type, capped at `+14`).
   All raw `matched_evidence` items and `supporting_transaction_ids` remain attached to every `account_risk` result.
2. **Behavioral Temporal & Flow Signals ($S_{\text{behavioral}} \in [0, 25]$, zero raw-degree points)**:
   - Rapid matched pass-through (`0–12` pts)
   - Low net retention & flow symmetry when rapid pass-through $\ge 0.30$ (`0–5` pts)
   - 1-hour concentrated burst when `max_unique_1h >= 4` (`0–5` pts)
   - Bidirectional counterparty overlap (`0–3` pts)
3. **Hard-Negative Mitigation (Legitimate Merchants & Payroll Aggregators)**:
   - **Steady High-Volume Merchant**: High degree (`unique_total_counterparties >= 8` or `total_tx_count >= 12`), no `cycle`/`layering`, low rapid pass-through (`< 0.25`), and steady timing (`effective 1h burst <= 0.35`, ignoring single-tx isolated payouts on the opposite side).
   - **Scheduled Payroll / Disbursement Aggregator**: Single funding source (`unique_in <= 1`), `unique_out >= 5`, no `fan_in`/`cycle`/`layering`, and either near-identical fixed payouts (`out_amount_cv <= 0.025`) or scheduled multi-hour duration (`active_span_hours >= 2.0` and `out_amount_cv <= 0.15`), with regular interval CV (`<= 0.35`).
   - When matched, any noisy `fan_in`/`fan_out` evidence is attenuated to `0.40x`, behavioral score is halved, and explicit `mitigation_notes` are recorded.

### 4.2 Optional Isolation Forest Anomaly Score

- **Model**: `StandardScaler` + `IsolationForest(n_estimators=200, contamination=0.08, random_state=42)` trained strictly on unlabeled `MODEL_FEATURE_COLUMNS` (default `min_fit_accounts = 15`; falls back cleanly to `deterministic_only` if insufficient rows or disabled).
- **Contamination Assumption**: `contamination` positions the unsupervised `decision_function == 0.0` boundary assuming that fraction of training rows are structural outliers; it does not alter relative ranking and is **not** a fraud prevalence guarantee.
- **Score Direction & Batch Invariance**:
  In `scikit-learn`, `decision_function(X)` is **lower/negative for anomalies**. We invert and map via training-frozen logistic scaling:
  $$\text{anomaly\_score} = \frac{100}{1 + \exp\big(\text{decision\_function}(x) / \sigma_{\text{train}}\big)}$$
  where $\sigma_{\text{train}} = \max(0.04, \text{std}(-d_{\text{train}}), \text{IQR}(-d_{\text{train}})/1.349)$ is frozen at `fit()` time. `anomaly_score == 50.0` aligns with the contamination boundary, `> 50` indicates structural outlier tendency, and `is_calibrated_probability` is hardcoded `False`.
- **Guarded Hybrid Blend**:
  $$\text{blended} = 0.80 \cdot \text{deterministic\_score} + 0.20 \cdot \text{anomaly\_score}$$
  subject to three safety invariants:
  1. **Deterministic alert preservation**: ML cannot push a confirmed non-merchant alert (`deterministic_score >= 40`) below `40.0`.
  2. **No unsupervised-only HIGH alerts**: Without graph evidence (`evidence_count == 0` and `deterministic_score < 20`), score is capped at `48.0`.
  3. **Steady merchant cap**: Verified merchant/payroll profiles cannot be escalated above `34.0` (`LOW`) by ML volume outlierness.

---

## 5. Honest Synthetic Benchmark & Evaluation Results

All metrics below are **explicitly synthetic** (`data/synthetic_benchmark/evaluation_report.json`), generated via `evaluation.py` using a **strict chronological split**:
- **Training Window (`T_train`, 2026-12-01 to 2026-12-03)**: `614` transactions, `214` accounts (unlabeled features only used to fit `IsolationForest`).
- **Test Window (`T_test`, 2026-12-04 to 2026-12-06)**: `786` transactions, `273` disjoint accounts (`25` positive scenario accounts = `9.16%` prevalence, `248` negatives including `10` hard-negative merchants & payrolls, with noisy degree alerts injected on half of the hard negatives).

### 5.1 Minimum Test Matrix (`10 / 10` Passed)

| Case | Outcome | Observed Key Output |
| :--- | :--- | :--- |
| `fan_in` | PASS | `BANK1:MULE_FANIN` = `82.02` (`HIGH`, `fan_in` + `rapid_forwarding`) |
| `fan_out` | PASS | `BANK1:DIST_FANOUT` = `79.59` (`HIGH`, `fan_out` + `rapid_forwarding`) |
| `layering` | PASS | All 5 chain accounts `40.00–56.23` (`MEDIUM`, `layering`) |
| `cycle` | PASS | All 3 chronological cycle accounts `50.14–59.18` (`MEDIUM`, `cycle`) |
| `non_chronological_cycle_control` | PASS | All 3 out-of-order accounts `14.57–22.36` (`LOW`) |
| `rapid_forwarding` | PASS | `BANK1:RF_MULE` = `50.18` (`MEDIUM`); endpoints `1.85–5.64` (`LOW`) |
| `legitimate_high_volume_merchant` | PASS | `BANK1:MERCHANT_COFFEE` (36 customers + noisy `fan_in`) = `21.28` (`LOW`, mitigated) |
| `legitimate_payroll_aggregator` | PASS | `BANK1:PAYROLL_ACCT` (14 payouts + noisy `fan_out`) = `26.73` (`LOW`, mitigated) |
| `empty_dataset` | PASS | `0` alerts, `status = "empty_dataset"` |
| `bad_csv` | PASS | Missing columns, invalid timestamps, and negative amounts raise `SchemaValidationError` |

### 5.2 Time-Split Ablation (`T_test`: `273` accounts, `25` positives = `9.16%` prevalence)

| Model Variant | Cutoff | Precision | Recall | F1 | PR-AUC | Hard-Neg FPs (`/10`) | Total FPs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Naive Degree Baseline (`unique_deg >= 8`) | `40.0` | `0.0510` | `0.2000` | `0.0813` | `0.1084` | **10 / 10** | 93 |
| Unsupervised Isolation Forest Alone | `60.0` | `0.4000` | `0.3200` | `0.3556` | `0.5627` | **7 / 10** | 12 |
| Member 3 Deterministic Risk Engine | `40.0` | `1.0000` | `1.0000` | `1.0000` | `1.0000` | **0 / 10** | 0 |
| Member 3 Hybrid Engine (`MEDIUM+`) | `40.0` | `1.0000` | `1.0000` | `1.0000` | `1.0000` | **0 / 10** | 0 |
| Member 3 Hybrid Engine (`HIGH` triage) | `70.0` | `1.0000` | `0.1200` | `0.2143` | `1.0000` | **0 / 10** | 0 |

**Interpretation**: Even when unsupervised Isolation Forest scores legitimate high-volume merchants and payroll aggregators high in statistical outlier space (`43.0–79.9`), Member 3's temporal flow + behavioral mitigation guards reduce hard-negative false positives from `10/10` (degree-only) and `7/10` (ML-only) to **`0/10`**.

---

## 6. Security, Data Integrity & AI Guardrails

FraudNet AI enforces five defense-in-depth controls in [security/](../security/__init__.py):

1. **Secure CSV Ingestion** ([ingestion_guard.py](../security/ingestion_guard.py)): Rejects oversized files (`10 MB`, `100,000` rows, `40` columns, `2,048` cell chars), path traversal filenames, unexpected extensions/MIME types, disguised binary magic bytes (`PK\x03\x04`, `%PDF-`, `\x00`, ELF/MZ), non-UTF-8 payloads, malformed rows, and invalid/non-positive/out-of-bounds amounts, and neutralizes CSV formula prefixes (`=`, `+`, `-`, `@`) via `sanitize_csv_cell`.
2. **SHA-256 Data Integrity** (`compute_sha256`, `IntegrityManifest`, `verify_upload_integrity`): Computes SHA-256 over uploaded CSV bytes and sorted canonical records, checks `expected_sha256` if provided, and detects post-upload file changes via constant-time `hmac.compare_digest`.
3. **API & Graph Protection** ([api_graph_guard.py](../security/api_graph_guard.py)): Enforces `ResourceLimits` (`max_cycle_length=6`, `max_path_depth=6`, `max_edges_for_analysis=100,000`, `max_evidence_items=10,000`, `max_accounts_scored=50,000`), `SlidingWindowRateLimiter`, and constant-time `EndpointAccessGuard` authentication on sensitive endpoints while leaving health checks open.
4. **AI Prompt-Injection & Non-Override Guard** ([prompt_guard.py](../security/prompt_guard.py)): Strips untrusted text columns (`description`, `memo`, `narrative`, `reference`) before feature engineering (`assert_no_untrusted_text_in_features`), detects injection signatures and isolates untrusted descriptions inside `<untrusted_data>` tags (`build_isolated_ai_context`), and locks authoritative detection scores/bands via `enforce_ai_non_override` / `attach_ai_summary` so AI cannot alter `risk_score`, `risk_band`, or `pattern_types`.
5. **Tamper-Evident Audit Logging** ([audit.py](../security/audit.py)): `AuditLogger` records `upload`, `blocked_request`, `integrity_failure`, and `investigation_action` events in append-only SHA-256 hash-chained JSONL (`verify_chain()`), stripping control characters and redacting sensitive keys (`token`, `secret`, `password`, `api_key`).

---

## 7. Known Limitations & Honest Boundaries

1. **Synthetic Benchmark Only**: Perfect `1.00` precision/recall on the synthetic `T_test` benchmark reflects clean simulated M2 pattern detections and does **not** generalize directly to real-world banking accuracy. Real production deployments encounter adversarial obfuscation, partial cross-bank visibility, and unmodeled legitimate bursts (e.g., sudden viral merchant flash sales).
2. **Evidence Dependency**: Because Member 3 relies on M2's graph evidence as its primary structural signal, if M2 misses a sophisticated laundering motif, the ML-only cap (`48.0`) flags mild review rather than raising a `HIGH` alert.
3. **Multi-Currency Without FX**: Without external FX rates, cross-currency raw amounts are intentionally left unsummed (`NaN`) and pass-through matching runs strictly within each single currency. Cross-currency layering (e.g., USD in, EUR out via on-account FX) requires supplying `fx_rates`.
4. **Decision Support, Not Proof**: Output bands indicate investigation priority for compliance analysts; human review of raw supporting transactions and external KYC context is mandatory before any action.

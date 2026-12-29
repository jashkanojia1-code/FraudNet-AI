# FraudNet AI — Member 3 Presentation Slides (6, 8, 9) & Judge Q&A Guide

All numbers below come directly from running `evaluation.py` (`data/synthetic_benchmark/evaluation_report.json`). Do not modify or round beyond verified output, and always state clearly that the benchmark is synthetic.

---

## Slide 6 — Risk Scoring + Explainability (Owner: Member 3)

**Headline**: *Bounded, Reproducible Risk Scoring Where Every Alert Carries Transaction-Level Proof*

**Key Points**:
- **Deterministic Core (`0–100`, Always Available)**:
  - **Graph Pattern Evidence (`0–75` pts)**: Weighted aggregation over `cycle` (`48`), `layering` (`45`), `rapid_forwarding` (`40`), `fan_in` (`42`), and `fan_out` (`40`), with secondary pattern decay (`0.55x`) and multi-pattern corroboration bonus (`+7` per extra distinct pattern, cap `+14`).
  - **Temporal & Pass-Through Behavior (`0–25` pts, 0 points for raw degree)**: Chronological FIFO inflow→outflow matching inside a `4h` window (`rapid_pass_through_min_ratio`, `rapid_forwarding_speed`), low net retention, `1h` burst concentration, and bidirectional overlap.
- **Hard-Negative Mitigation**:
  - Steady high-volume merchants & scheduled payroll aggregators (`1 -> N` fixed salary / multi-hour batches) are attenuated (`0.40x` on degree signals) with explicit `mitigation_notes`.
- **Optional Guarded Hybrid ML (`0.80` Deterministic + `0.20` Isolation Forest)**:
  - Trained strictly on `34` unlabeled behavioral/temporal features (`assert_no_label_leakage`).
  - ML cannot suppress a confirmed deterministic pattern alert below `40.0` (`MEDIUM`), cannot raise a `HIGH` alert without graph evidence (capped at `48.0`), and cannot escalate verified steady merchants above `34.0` (`LOW`).
- **Action Bands**: `LOW` (`<40`), `MEDIUM` (`40–69.9`: Review), `HIGH` (`70–100`: Priority Investigation).
- **Explainability Guarantee**: Every `account_risk` returns `matched_evidence`, `supporting_transaction_ids`, `contributing_factors`, and an investigator narrative — and explicitly sets `is_calibrated_probability = false`.

---

## Slide 8 — Evaluation & False-Positive Control (Owner: Member 3 + Member 2)

**Headline**: *Validated Across Minimum Matrix & Chronologically Split Synthetic Benchmark (No Leakage)*

**Evaluation Design (Synthetic Benchmark Disclosure)**:
- **Train Window (`T_train`, Dec 1–3)**: `614` tx, `214` accounts — used **only** to fit `StandardScaler` + `IsolationForest` on unlabeled features.
- **Test Window (`T_test`, Dec 4–6)**: `786` tx, `273` disjoint accounts (`25` suspicious accounts = `9.16%` prevalence; `248` legitimate accounts including `10` hard-negative merchants & payrolls with injected noisy degree alerts).
- **Minimum Test Matrix**: **`10 / 10` cases passed (`100%`)** — `fan_in`, `fan_out`, `layering`, `cycle`, `non_chronological_cycle_control`, `rapid_forwarding`, `legitimate_high_volume_merchant`, `legitimate_payroll_aggregator`, `empty_dataset`, and `bad_csv`.

**Time-Split Benchmark Results (`T_test`, `N = 273`, `9.16%` positive prevalence)**:

| Method | Cutoff | Precision | Recall | F1 | PR-AUC | Hard-Neg FPs (`/10`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Naive Degree Baseline (`deg >= 8`) | `40.0` | `0.051` | `0.200` | `0.081` | `0.108` | **10 / 10** |
| Isolation Forest Alone (Unsupervised) | `60.0` | `0.400` | `0.320` | `0.356` | `0.563` | **7 / 10** |
| **Member 3 Deterministic Engine** | `40.0` | **`1.000`** | **`1.000`** | **`1.000`** | **`1.000`** | **`0 / 10`** |
| **Member 3 Hybrid Engine (`MEDIUM+`)** | `40.0` | **`1.000`** | **`1.000`** | **`1.000`** | **`1.000`** | **`0 / 10`** |

**Concrete False-Positive Control Example (`BANK1:TE_MERCH_00`)**:
- `36` distinct customers over `67.2h`, rapid pass-through `0.00`, `1h` burst `0.00`, plus noisy `fan_in` (`sev=0.62`):
- **Naive Degree Score**: `100.0` (False Positive) | **Isolation Forest Index**: `62.85` (Statistical outlier) | **Member 3 Hybrid Score**: **`20.9` (`LOW`)** with logged mitigation note.

---

## Slide 9 — Impact, Feasibility & Honest Limitations (Owner: Member 1 + Member 3)

- **Who Investigates**: Bank AML/fraud operations analysts and fintech compliance teams triaging multi-account mule rings that slip past single-transaction threshold rules.
- **Human-in-the-Loop Design**: FraudNet AI prioritizes review queues with graph paths and transaction IDs; **human analysts verify KYC/merchant context before any account action**.
- **Data & Privacy Feasibility**: Operates strictly on canonical transaction metadata (`transaction_id`, `timestamp`, `source/destination_account`, `amount`, `currency`); no PII or customer names required.
- **Honest Limitations (What Is NOT Proven)**:
  1. Flagging suspicious flow ≠ proof of fraud or criminal intent.
  2. Synthetic benchmark metrics (`1.00`) validate deterministic logic & merchant controls under clean simulated detectors; real-world accuracy requires labeled production validation.
  3. Cross-currency layering without FX rates cannot sum across currencies (`amount_base = NaN`, evaluated per currency).
  4. Isolation Forest outputs structural outlier scores, never calibrated probabilities.

---

## Judge Q&A Cheat Sheet (Member 3 Must-Know Answers)

### Q1: "Why did your synthetic test get 1.00 Precision/Recall? Isn't that suspicious?"
> **Answer**: "We explicitly disclose that `1.00` is on a **synthetic** benchmark where Member 2's pattern motifs are cleanly simulated—we are **not** claiming 1.00 real-world fraud accuracy. What *is* informative in our table is the ablation across four baselines on the exact same 273-account future test split: a naive degree rule achieves only `0.051` precision (`93` FPs, `10/10` on merchants/payrolls), and unsupervised Isolation Forest alone gets `0.400` precision (`7/10` merchant/payroll FPs). Our deterministic + hybrid guards cut those hard-negative false positives to `0/10` while keeping every simulated pattern detected."

### Q2: "What does your Isolation Forest score mean, and is it a fraud probability?"
> **Answer**: "No — we explicitly enforce `is_calibrated_probability = False`. In `scikit-learn`, `IsolationForest.decision_function(X)` is negative for structural anomalies and positive for normal points. We negate it and apply a training-frozen logistic scaling anchored at `decision_function == 0 -> 50.0` (the `contamination=0.08` boundary). So `anomaly_score` in `[0, 100]` measures *how structurally unusual an account's 34-feature vector is relative to training traffic*, not the probability of fraud. In fact, our benchmark shows legitimate payroll accounts score `63.8–79.9` on Isolation Forest simply because payroll volume is rare."

### Q3: "How do you prevent label leakage and temporal leakage?"
> **Answer**: "Three structural controls:
> 1. `normalize_transactions()` strips all `RESERVED_LABEL_COLUMNS` before feature extraction, and `assert_no_label_leakage()` raises `LabelLeakageError` if any label column ever reaches feature selection, model fitting, or `score_accounts()`.
> 2. `extract_ground_truth_labels()` strictly separates `transaction`-level and `account`-level labels so they can never be mixed.
> 3. In our benchmark, `StandardScaler` and `IsolationForest` (plus its scaling factor $\sigma_{\text{train}}$) are fitted **only** on `T_train` (`Dec 1–3`) and tested strictly on disjoint future accounts in `T_test` (`Dec 4–6`). Scoring 1 account gives the exact same number as scoring 273 accounts—zero batch leakage."

### Q4: "How do you stop busy legitimate merchants or payroll accounts from triggering false positives?"
> **Answer**: "First, our behavioral risk score assigns **zero points** to raw counterparty degree or raw transaction counts. Second, instead of weak account-average holding time, we run chronological FIFO inflow→outflow matching inside a `4h` rapid-forwarding window and rolling `1h` counterparty burst windows. Third, we explicitly recognize steady high-volume merchants (high degree, low rapid pass-through, low `1h` burst) and regular payroll aggregators (`1 -> N` fixed salaries or multi-hour scheduled cadence), attenuating degree-only `fan_in`/`fan_out` scores to `0.40x` and capping ML volume outlier escalations at `34.0` (`LOW`)."

### Q5: "How do you handle multi-currency transfers?"
> **Answer**: "We strictly obey 'never sum different currencies without conversion.' If `fx_rates` is supplied, amounts convert cleanly to `amount_base`. If mixed currencies appear without `fx_rates`, `total_inflow_amount`, `total_outflow_amount`, and `net_flow_amount` are suppressed (`NaN`) for multi-currency accounts, and rapid pass-through matching runs **separately per currency** so sending `100 USD` after receiving `10,000 INR` is never mistaken for a 1% pass-through."

### Q6: "What happens if ML is unstable or disabled at demo time?"
> **Answer**: "ML is completely optional (`ml_model=None` or `< 15` accounts automatically triggers `deterministic_only` mode). Even when enabled, ML carries only `0.20` weight and has a floor guard preventing it from suppressing any confirmed deterministic pattern alert below `40.0`."

### Q7: "How do you protect against malicious uploads, tampering, DoS, and prompt injection?"
> **Answer**: "We enforce defense-in-depth across five controls: (1) `validate_and_ingest_csv` rejects oversized files (`>10 MB`), bad extensions/MIME types, disguised binary magic bytes (`PK`, `%PDF`, null bytes), malformed rows, and negative/NaN amounts; (2) SHA-256 hashing (`IntegrityManifest` + `verify_upload_integrity`) detects any post-upload file changes; (3) `validate_graph_limits`, `SlidingWindowRateLimiter`, and `EndpointAccessGuard` bound traversal depth/cycles and guard sensitive endpoints; (4) transaction descriptions are stripped from all ML/feature columns, sanitized inside `<untrusted_data>` tags, and locked by `enforce_ai_non_override` so AI can never alter `risk_score`, `risk_band`, or `pattern_types`; and (5) a SHA-256 hash-chained `AuditLogger` records uploads, blocked requests, integrity failures, and investigator actions."

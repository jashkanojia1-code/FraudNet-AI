# FraudNet AI — Frontend Requirements

## 1. Application Shell & Design System (`SHELL`)
- **SHELL-01:** Dark-themed financial intelligence UI (dark navy/charcoal background, elevated card surfaces, cyan primary accent, risk semantic colors, Inter/Geist typography).
- **SHELL-02:** Responsive sidebar navigation across the 5 core sections (Overview Dashboard, Transaction Network Explorer, Fraud Pattern Detection, Risk Analysis & Explainability, Investigation & Reports).
- **SHELL-03:** Top header with CSV Upload (`POST /api/v1/transactions/upload`), Run Detection (`POST /api/v1/detection/run` with offline mock fallback), investigator sign-in modal, and live backend/mock status indicator.
- **SHELL-04:** Consistent empty, loading, and error states across all views.

## 2. Overview Dashboard (`DASH`)
- **DASH-01:** 5 KPI cards (Total Transactions Analyzed, Suspicious Transactions, High-Risk Accounts, Potential Mule Networks, Total Suspicious Transaction Amount) with icons and supporting context.
- **DASH-02:** Fraud Activity Timeline (time-series comparing normal transaction volume, suspicious transaction volume, and fraud alerts).
- **DASH-03:** Risk Distribution donut chart (Low, Medium, High, Critical Risk).
- **DASH-04:** Fraud Pattern Distribution bar chart (Circular Transactions, Layering, Rapid Movement, Fan-In, Fan-Out).

## 3. Transaction Network Explorer (`NET`)
- **NET-01:** Interactive Cytoscape.js network graph (accounts as nodes sized by activity/volume and colored by risk level; transactions as directed edges sized by amount with suspicious highlights).
- **NET-02:** Full graph controls: zoom, pan, drag nodes, select account/transaction, highlight connected accounts, filter by risk level & transaction amount, search account ID, isolate suspicious clusters, and reset graph.
- **NET-03:** Account Details side panel showing Account ID, risk score/category, incoming/outgoing totals & counts, connected accounts, detected patterns, and transaction history.
- **NET-04:** Dedicated Circular Transaction Visualization highlighting complete cycles, start/end accounts, amounts, directions, cycle length, and timestamps.
- **NET-05:** Sankey Money Flow Diagram (Apache ECharts) showing origin, intermediary accounts, destinations, and flow amounts.

## 4. Fraud Pattern Detection (`PAT`)
- **PAT-01:** Layering Analysis view showing multi-hop transaction chains (source, intermediaries, destination, hop count, amounts, time intervals, suspicion indicators).
- **PAT-02:** Fan-In / Fan-Out hub-and-spoke visualization showing central account, incoming/outgoing spokes, amounts, connected count, and concentration indicators.
- **PAT-03:** Rapid Movement Analysis timeline/scatter plot showing incoming vs. outgoing time, time delta, amounts, and % of funds transferred onward.
- **PAT-04:** Pattern Detection Summary cards/table with severity, affected accounts, and related transactions, clearly noting patterns are suspicious indicators rather than proof of fraud.

## 5. Risk Analysis & Explainability (`RISK`)
- **RISK-01:** Risk Score Breakdown chart showing contributing factors (clearly labelled when using illustrative mock values vs. model outputs).
- **RISK-02:** Account Risk Heatmap (Apache ECharts) to surface clusters of high-risk accounts.
- **RISK-03:** Explainable Risk Report per selected account showing overall score, category, detected patterns, supporting evidence, suspicious paths, connected accounts, stats, and clear separation between rule-based indicators, model explanations, and investigator conclusions.

## 6. Investigation & Reports (`INV`)
- **INV-01:** Investigation workspace listing suspicious accounts, suspicious transactions, detected fraud networks, pattern classifications, risk scores, and investigation statuses.
- **INV-02:** Account investigation detail view linking to connected network, suspicious paths, and risk flag reasons.
- **INV-03:** Report generation and export (CSV and printable/PDF summary).

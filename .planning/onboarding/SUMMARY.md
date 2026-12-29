# FraudNet AI — Onboarding Summary

## What Was Mapped & Initialized

1. **Codebase Map (`.planning/codebase/`):**
   - `STACK.md` — React 19.3.1, Vite 8.4.5, Tailwind CSS 4.3.5, `styled-components`, `cytoscape`, `recharts`, `lucide-react`, Express 5.3.0 backend.
   - `INTEGRATIONS.md` — Express REST endpoints (`/api/v1/health`, `/api/v1/transactions/upload`, `/api/v1/transactions`, `/api/v1/detection/run`) and offline `MOCK_DETECTION` fallback.
   - `ARCHITECTURE.md` — Current monolithic `frontend/src/App.jsx` structure and backend CSV ingestion flow.
   - `STRUCTURE.md` — Full directory layout across `backend/`, `frontend/`, and `sample_data/`.
   - `CONVENTIONS.md` — `oxlint`, JSX patterns, `styled-components` + Tailwind usage.
   - `TESTING.md` — Current absence of automated test suites; `sample_data/*.csv` fixtures.
   - `CONCERNS.md` — Stubbed `/api/v1/detection/run`, missing `@tailwindcss/vite` plugin in `vite.config.js`, light-theme hardcoded components, and missing multi-section architecture.

2. **Project Planning Artifacts (`.planning/`):**
   - `PROJECT.md` — Vision, brownfield baseline, and design/visualization direction.
   - `REQUIREMENTS.md` — Traceable requirements across `SHELL`, `DASH`, `NET`, `PAT`, `RISK`, and `INV`.
   - `ROADMAP.md` — 8-phase frontend implementation plan.
   - `STATE.md` — Current progress and key architectural decisions.

## Recommended Next Step

Begin **Phase 2 (Application Layout & Design System)** — either directly by asking to start Phase 2, or via `/gsd-plan-phase 2` if you want a detailed execution plan first.

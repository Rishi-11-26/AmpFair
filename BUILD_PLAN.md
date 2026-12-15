# AmpFair Build Plan

## 1. Objective
Deliver a production-quality, deterministic EV charging simulation and scheduling prototype comparing a conventional **FIFO** baseline against **AmpFair** (deadline-aware, fairness-conscious, tariff-sensitive, grid-constrained scheduler).

## 2. Phases
1. **Planning & Architecture**: Establish `BUILD_PLAN.md`, `ARCHITECTURE.md`, `TASKS.md`, `DECISIONS.md`.
2. **Project Scaffolding**: Initialize React 19 + TypeScript (strict) + Vite + Tailwind CSS v4 + Recharts + Lucide Icons + Vitest + React Testing Library.
3. **Core Scheduling Engine (`src/engine/`)**:
   - `types.ts`: Domain models for vehicles, chargers/site infrastructure, tariff profiles, time slots (96 x 15-min slots), schedules, metrics, explanations, and validation errors.
   - `constants.ts`: Centralized configuration (slot duration = 15 min, slots per day = 96, scoring weights, starvation thresholds, default tariff).
   - `time.ts`: Pure 24-hour slot conversion, formatting (`HH:MM`), window overlap, and duration helpers.
   - `validation.ts`: Explicit input validation for site infrastructure, tariffs, and vehicle parameters.
   - `fifo.ts`: Deterministic First-In-First-Out baseline scheduler.
   - `ampfair.ts`: Two-stage deterministic AmpFair scheduler (feasibility/urgency assessment + weighted priority & anti-starvation slot allocation).
   - `metrics.ts`: Schedule-derived metrics (energy delivered/unmet, deadline satisfaction, average waiting time, peak grid demand, estimated cost, charger utilization, Jain's fairness index).
   - `explanations.ts`: Per-vehicle causal explanations derived directly from slot allocations and constraint bottlenecks.
   - `sensitivity.ts`: Parameter sweep over charger count and grid import capacity.
   - `presets.ts`: Three internally consistent presets (Apartment Complex, University Campus, Office Parking).
4. **Verification (Engine)**: Unit tests for edge cases, stress test (50+ vehicles), and property/invariant tests verifying all hard constraints.
5. **User Interface (`src/components/`, `src/pages/`, `src/hooks/`)**:
   - Clean, high-contrast energy-management dashboard (light/neutral engineering palette, no decorative clutter).
   - Overview KPIs & scheduling status.
   - Scenario configuration (infrastructure, 24h tariff editor, vehicle table with add/edit/delete, presets, reset, localStorage persistence).
   - 24-hour Gantt-style charger/vehicle timeline with departure deadline markers and unmet demand indicators.
   - Grid demand stacked area/line chart (base load, charging load, total load vs. grid import limit).
   - Side-by-side FIFO vs. AmpFair comparison with honest trade-off analysis.
   - Vehicle-level detail & causal decision explanations.
   - Sensitivity analysis view + CSV schedule export + JSON/Markdown summary download.
6. **Verification (UI & E2E)**: React Testing Library component & workflow tests, `npm run build`, and live local browser verification.
7. **Documentation**: Complete `README.md`, `METHODOLOGY.md`, `LIMITATIONS.md`, `TEST_REPORT.md`, `ITERATION_LOG.md`.

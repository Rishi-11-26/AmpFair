# AmpFair — Intelligent Shared EV Charging Scheduler

**Live Demo:** https://ampfair.vercel.app/

AmpFair is a deterministic, deadline-aware, fairness-conscious, and grid-constrained EV charging simulation and planning prototype for shared charging facilities (apartments, university campuses, and office parking).

## Problem Statement
Shared EV charging sites face competing constraints:
- Multiple vehicles arrive and depart at different times with varying battery capacities, initial/target states of charge (SoC), power limits, and priorities.
- Available chargers and site transformer/grid import limits (after accounting for building base load) are strictly bounded.
- A conventional First-In-First-Out (FIFO) scheduler ignores departure deadlines, energy urgency, and time-of-use electricity tariffs—frequently leaving urgent vehicles undercharged or distributing energy unfairly.

## Product Value
AmpFair demonstrates a transparent, reproducible scheduling strategy and compares its decisions side-by-side against a genuine FIFO baseline on identical inputs, providing per-vehicle causal explanations for every charging allocation and unmet demand bottleneck.

## Key Features
- **Pure TypeScript Scheduling Engine (`src/engine/`)**: Independent of React/UI, deterministic across identical inputs, 24-hour horizon divided into 96 x 15-minute slots (`00:00`–`24:00`).
- **Two Independent Schedulers**:
  - **FIFO Baseline**: Strict arrival-order allocation respecting all physical & grid limits.
  - **AmpFair Scheduler**: Two-stage feasibility/laxity assessment + composite scoring (urgency, fairness deficit, anti-starvation, priority, tariff sensitivity).
- **Hard Constraint Enforcement**: Arrival/departure windows, non-negative energy, demand caps, charger count & power caps, and site grid limit (`baseLoad + chargingLoad <= gridLimit`).
- **Three Built-In Presets**: Apartment Complex, University Campus, and Office Parking.
- **Full Interactive UI**: Overview KPIs, infrastructure & fleet editor, 24-hour Gantt timeline, stacked grid demand chart, side-by-side FIFO vs. AmpFair comparison, per-vehicle causal explanations, sensitivity sweeps (grid limit & charger count), LocalStorage persistence, CSV export, and Markdown summary download.

## Architecture
- `src/engine/` — Domain types, time utilities, validation, allocation engine, FIFO, AmpFair, metrics, explanations, sensitivity analysis, presets.
- `src/utils/` — LocalStorage persistence and CSV/Markdown export.
- `src/hooks/` — `useScenario` hook connecting validation, live simulation, and persistence.
- `src/components/` — Modular dashboard components.
- `src/tests/` — Engine unit tests, 60-vehicle stress & invariant tests, and React Testing Library UI tests.

## Technology Stack
- React 19, TypeScript (strict), Vite 6, Tailwind CSS v4, Recharts, Lucide React, Vitest, React Testing Library.

## Local Installation & Usage
```bash
npm install
npm run dev      # Start local dev server
npm test         # Run unit, invariant, and UI tests
npm run build    # Type-check and build production bundle
```

## Scheduling Methodology & Limitations
See [METHODOLOGY.md](./METHODOLOGY.md) for exact scoring formulas and metric definitions, and [LIMITATIONS.md](./LIMITATIONS.md) for simulation assumptions and scope boundaries.

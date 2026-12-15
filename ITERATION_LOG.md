# Iteration Log

## Iteration 1: Planning & Architecture
- Inspected empty workspace `d:\AmpFair prjt`.
- Authored `BUILD_PLAN.md`, `ARCHITECTURE.md`, `TASKS.md`, `DECISIONS.md`.

## Iteration 2: Core Scheduling Engine
- Implemented `src/engine/` with strict TypeScript types, 96-slot 15-min time utilities, input validation, shared constraint-enforcing slot allocator, FIFO baseline, two-stage AmpFair scheduler, metrics (including Jain's fairness index), causal explanations, sensitivity sweeps, and 3 realistic presets.

## Iteration 3: UI, Persistence & Exports
- Scaffolded React 19 + Vite + Tailwind v4 + Recharts + Vitest.
- Built modular UI components (`Header`, `OverviewCards`, `ScenarioConfig`, `ScheduleTimeline`, `GridDemandChart`, `StrategyComparison`, `VehicleDetails`, `SensitivityPanel`).
- Added LocalStorage persistence (`src/utils/storage.ts`) and CSV/Markdown export (`src/utils/export.ts`).

## Iteration 4: Testing & Local Verification
- Added engine unit tests (`engine.test.ts`), 8-invariant + 60-vehicle stress tests (`invariants.test.ts`), and React Testing Library UI tests (`ui.test.tsx`).

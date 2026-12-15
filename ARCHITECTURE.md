# AmpFair Architecture

## 1. Design Principles
- **Strict Separation of Concerns**: `src/engine/` is 100% pure TypeScript with zero React, DOM, or browser dependencies. It can run in Node, Vitest, or a browser.
- **Deterministic Reproducibility**: Given identical `ScenarioInput`, both FIFO and AmpFair produce bit-for-bit identical schedules, metrics, and explanations.
- **Single Source of Truth**: UI never computes metrics or schedules independently. Every chart, table, and explanation reads directly from `SimulationResult` produced by `runSimulation(scenario)`.
- **Fail-Loudly Validation**: Invalid inputs are caught by `validateScenario()` before scheduling runs, preventing silent corruption.

## 2. Directory Structure
```text
src/
  engine/
    types.ts          # Domain types and interfaces
    constants.ts      # Centralized horizon & scoring constants
    time.ts           # 15-min slot math (0..95) and HH:MM formatting
    validation.ts     # Infrastructure, tariff, and vehicle validation
    allocation.ts     # Shared constraint-enforcing slot allocation helpers
    fifo.ts           # FIFO baseline scheduler
    ampfair.ts        # AmpFair two-stage scheduler
    metrics.ts        # Schedule quality & Jain's fairness index
    explanations.ts   # Causal per-vehicle & site explanations
    sensitivity.ts    # Grid capacity & charger count sweep
    presets.ts        # Apartment Complex, University Campus, Office Parking
    index.ts          # Public engine API (runSimulation, compareStrategies)
  utils/
    export.ts         # CSV and summary report generators
    storage.ts        # LocalStorage persistence with schema versioning
  hooks/
    useScenario.ts    # Scenario state, validation, presets, and persistence
  components/
    Header.tsx
    OverviewCards.tsx
    ScenarioConfig.tsx
    ScheduleTimeline.tsx
    GridDemandChart.tsx
    StrategyComparison.tsx
    VehicleDetails.tsx
    SensitivityPanel.tsx
  tests/
    engine.test.ts
    invariants.test.ts
    ui.test.tsx
  App.tsx
  main.tsx
  index.css
```

## 3. Data Flow
`ScenarioInput` -> `validateScenario()` -> `[FIFO Scheduler, AmpFair Scheduler]` -> `ScheduleOutput` -> `[computeMetrics(), generateExplanations()]` -> `StrategyResult` -> `ComparisonResult` -> React UI.

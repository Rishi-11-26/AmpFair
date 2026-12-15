# AmpFair Test Report

## Summary
- **Test Runner**: Vitest v3.2.7 (`jsdom` environment for UI tests)
- **Test Files**: 5 passed (5 total)
- **Test Cases**: 18 passed (18 total)

## Test Suites

### 1. Engine Unit Tests (`src/tests/engine.test.ts` — 7 tests)
- Input validation (invalid windows, negative SoC delta, duplicate IDs, base load > grid limit).
- FIFO vs. AmpFair arrival-order vs. deadline urgency.
- Zero-demand vehicles, impossible deadlines, simultaneous arrivals, and strict determinism.

### 2. Preset & Stress Invariant Tests (`src/tests/invariants.test.ts` — 2 tests)
- All 8 hard invariants verified across all 3 presets (`Apartment Complex`, `University Campus`, `Office Parking`) and a 60-vehicle stress scenario.

### 3. 18-Scenario Benchmark Suite (`src/tests/benchmark.test.ts` — 1 test, 18 scenarios)
- Independently verifies all hard constraints via `verifyHelper.ts` across 18 edge/adversarial scenarios (1 EV, 10 EVs/1 charger, 50 EVs/4 chargers, simultaneous arrivals, identical deadlines, late urgent arrival, low-priority tight deadline, battery disparity, limited grid, base-load blackout, tariff spread, impossible requirements, zero-demand, all full, FIFO optimal, AmpFair advantage, cost vs. deadline, fairness vs. urgency).
- Measured highlights:
  - `10: High Base Load Blackout`: FIFO `75%` DL (`114.8 kWh`) vs. AmpFair `100%` DL (`120.0 kWh`, `J=1.000`).
  - `11: Large Tariff Spread`: FIFO `$33.00` vs. AmpFair `$5.28` (`100%` DL).
  - `16: AmpFair Advantage`: FIFO `50%` DL (`97.5 kWh`, `J=0.500`) vs. AmpFair `100%` DL (`142.5 kWh`, `J=1.000`).
  - `17: Cost vs Deadline Conflict`: AmpFair `100%` DL (does not sacrifice deadline for tariff).

### 4. Seeded Property, Edge-Case & Performance Tests (`src/tests/property.test.ts` — 4 tests)
- **120 deterministic seeded scenarios**: Zero hard-constraint violations under independent verification.
- **Boundary & edge cases**: `00:00–00:15` and `23:45–24:00` slots, `0.05 kWh` fractional energy, empty fleet, zero chargers, negative tariffs.
- **Performance (FIFO + AmpFair combined)**: `10 EVs: 1.41 ms` | `50 EVs: 3.87 ms` | `100 EVs: 7.39 ms` | `250 EVs: 13.84 ms`.

### 5. UI Workflow Tests (`src/tests/ui.test.tsx` — 4 tests)
- Preset switching, strategy toggling, vehicle add/remove with `localStorage` persistence, validation error blocking stale results, and CSV export.

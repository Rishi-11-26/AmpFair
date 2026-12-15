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
- Independently verifies all hard constraints via `verifyHelper.ts`.
- Before-and-after 3-tier deadline protection:
  - `03: 50 EVs / 4 Chargers`: AmpFair DL improved `0% -> 8%` (matching FIFO `8%`, `J=0.649 > 0.645`).
  - `05: Identical Deadlines`: AmpFair DL improved `38% -> 75%` (`100%` of the 6 individually feasible EVs).
  - `10: High Base Load Blackout`: AmpFair achieved `100%` DL (`120.0 kWh`, `J=1.000`) vs. FIFO `75%` (`114.8 kWh`).
  - `11: Large Tariff Spread`: AmpFair reduced cost `$33.00 -> $5.28` at `100%` DL.
  - `16: AmpFair Advantage`: AmpFair achieved `100%` DL (`142.5 kWh`, `J=1.000`) vs. FIFO `50%` (`97.5 kWh`, `J=0.500`).
  - `18: Fairness vs Urgency Conflict`: AmpFair DL improved `25% -> 50%` (`J=0.537`).

### 4. Seeded Property, Edge-Case & Performance Tests (`src/tests/property.test.ts` — 4 tests)
- **120 deterministic seeded scenarios**: Zero hard-constraint violations under independent verification.
- **Boundary & edge cases**: `00:00–00:15` and `23:45–24:00` slots, `0.05 kWh` fractional energy, empty fleet, zero chargers, negative tariffs.
- **Performance (FIFO + AmpFair combined)**: `10 EVs: 2.23 ms` | `50 EVs: 7.78 ms` | `100 EVs: 7.94 ms` | `250 EVs: 20.48 ms`.

### 5. UI Workflow Tests (`src/tests/ui.test.tsx` — 4 tests)
- Preset switching, strategy toggling, vehicle add/remove with `localStorage` persistence, validation error blocking stale results, and CSV export.

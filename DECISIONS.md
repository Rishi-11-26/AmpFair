# AmpFair Architectural & Engineering Decisions

## D1: 24-Hour Abstract Horizon vs. Multi-Day Calendar
- **Decision**: Use an abstract 24-hour scheduling horizon (`00:00` to `24:00`) divided into `96` discrete 15-minute slots (`0..95`). Overnight stays (e.g., arriving `18:00`, departing `07:00`) are explicitly modeled by allowing `departureSlot > arrivalSlot` up to `95` within a shifted/single-day window OR by defining the horizon as a 24-hour operational cycle where overnight scenarios (like Apartment Complex) use a 24h cycle starting at `12:00` or standard `00:00-24:00` with clear documentation.
- **Refinement**: To make all three presets (Apartment overnight, University daytime, Office daytime) intuitive in `HH:MM`, we model a 24-hour operational window `[0, 96)` in `00:00–24:00` local simulation time where `arrivalTime < departureTime` within `[00:00, 24:00]`, OR if we support overnight wrapping? Supporting `00:00–24:00` strictly (`0 <= arrivalSlot < departureSlot <= 96`) keeps the 24-hour timeline chart, grid load chart, and tariff curve 100% unambiguous without wrap-around ambiguity. For Apartment Complex, we can represent an evening-to-midnight or morning-to-evening/early-morning cycle, or better: `00:00` to `24:00` where Apartment Complex models residents arriving from `06:00`–`22:00` or we can use `00:00–24:00` with overnight residents arriving `00:00` (already parked) and departing `06:00–09:00`, plus daytime/evening arrivals! Even better: `00:00–24:00` with `arrival < departure` is completely clear, zero wrap-around bugs, and every slot `0..95` maps 1:1 to `00:00..23:45`.

## D2: Scheduling Engine Independence & Strict Constraints
- **Decision**: Both FIFO and AmpFair share a common constraint-enforcing allocation helper (`allocateSlotEnergy`) that guarantees:
  1. `slot >= arrivalSlot && slot < departureSlot`
  2. `energyKwh >= 0`
  3. `powerKw <= min(vehicle.maxChargePowerKw, chargerPowerKw)`
  4. `activeChargers <= site.chargerCount`
  5. `totalChargingPowerKw <= max(0, site.gridLimitKw - baseLoadKw[slot])`
  6. `cumulativeEnergyKwh <= vehicle.energyRequiredKwh`

## D3: AmpFair Scoring & Anti-Starvation Design
- **Decision**: Two-stage deterministic slot-by-slot heuristic:
  - **Stage 1 (Feasibility & Urgency)**: At each slot `t`, compute each present, unfinished vehicle's remaining energy `rem_i`, remaining slots `remSlots_i = departureSlot_i - t`, maximum deliverable energy in remaining time `maxDeliverable_i`, and **laxity** `laxity_i = remSlots_i - ceil(rem_i / (pMax_i * 0.25))`. Vehicles with `laxity_i <= 0` are in critical/deficit state.
  - **Stage 2 (Prioritized Allocation + Anti-Starvation)**: Rank eligible vehicles by a transparent composite score combining:
    - Urgency / inverse laxity (deadline pressure)
    - Fairness deficit (vehicles with lower current satisfaction ratio `delivered / required` get a boost, directly improving Jain's fairness index)
    - Priority tier (`high` > `normal` > `low`)
    - Tariff sensitivity (if a vehicle has ample laxity and current slot tariff is high relative to its remaining window's minimum tariff, defer slightly—unless chargers/grid would go idle or laxity drops below safety buffer)
    - Anti-starvation age (`slotsWaitedSinceLastCharge`): monotonically increases priority for any waiting vehicle so no vehicle is perpetually postponed.
  - **Deterministic Tie-Breaking**: `(score desc, departureSlot asc, arrivalSlot asc, id asc)`.

## D4: Jain's Fairness Index Definition
- **Decision**: Define per-vehicle satisfaction `s_i`:
  - If `energyRequiredKwh_i > 0`: `s_i = clamp(energyDeliveredKwh_i / energyRequiredKwh_i, 0, 1)`.
  - Vehicles with `0 kWh` required energy are excluded from fairness division (or treated as `1.0` if all vehicles have `0` demand; documented explicitly in `METHODOLOGY.md`).
  - Jain's Fairness Index: `J = (sum(s_i))^2 / (N * sum(s_i^2))` for `N` vehicles with positive demand. Range `(0, 1]`, where `1.0` means every vehicle received the exact same satisfaction ratio.

## D5: Styling & Visualization
- **Decision**: Tailwind CSS v4 with a crisp, light-mode industrial/energy-management palette (slate neutrals, emerald for AmpFair, slate/amber for FIFO, rose for constraint limits/unmet demand). Recharts for Grid Demand & Sensitivity charts; custom SVG/CSS Grid for the 24-hour 96-slot Charger/Vehicle Timeline so it is crisp, interactive, and testable.

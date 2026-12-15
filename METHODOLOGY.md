# AmpFair Scheduling Methodology

## 1. Time Model
- **Horizon**: Abstract 24-hour operational cycle (`00:00` to `24:00`), divided into `96` discrete 15-minute slots (`0..95`), each `0.25` hours (`SLOT_HOURS = 0.25`).
- Each vehicle `i` has an arrival slot `a_i in [0, 95]` and departure slot `d_i in [1, 96]` with `d_i > a_i`.

## 2. Hard Constraints (Enforced for Both FIFO & AmpFair)
For every slot `t in [0, 95]` and vehicle `i`:
1. **Availability Window**: Allocation `E_{i,t} = 0` if `t < a_i` or `t >= d_i`.
2. **Non-Negativity**: `P_{i,t} >= 0`, `E_{i,t} = P_{i,t} * 0.25 >= 0`.
3. **Demand Cap**: `sum_t E_{i,t} <= E_req,i = Capacity_i * (TargetSoC_i - InitSoC_i) / 100`.
4. **Power Cap**: `P_{i,t} <= min(MaxChargePower_i, ChargerMaxPower)`.
5. **Charger Count**: Active vehicles in slot `t` `<= ChargerCount`, each assigned a distinct `chargerIndex in [0, ChargerCount - 1]`.
6. **Grid Capacity**: `BaseLoad_t + sum_i P_{i,t} <= GridLimit`.

## 3. FIFO Baseline
Orders present, unfinished vehicles by `(arrivalSlot asc, departureSlot asc, id asc)` and allocates up to `ChargerCount` chargers and `GridLimit - BaseLoad_t` kW greedily in each slot.

## 4. AmpFair Two-Stage Heuristic
### Stage 1: Feasibility & Laxity
For each present, unfinished vehicle `i` at slot `t`:
- `remainingSlots = d_i - t`
- `pMax = min(MaxChargePower_i, ChargerMaxPower)`
- `slotsNeeded = ceil(remainingEnergy_i / (pMax * 0.25))`
- `laxity = remainingSlots - slotsNeeded`

### Stage 2: Three-Tier Priority & Safe Tariff Deferral
Vehicles are partitioned into three strict priority tiers before scoring:
1. **Tier 1 (Critical Achievable Deadlines)**: Vehicles that are still individually feasible (`laxity >= 0` and `feasibleEnergyRemaining >= remKwh`) and have `laxity <= 2` slots. Ordered by `(laxitySlots asc, departureSlot asc, score desc)` to protect achievable deadlines on the razor's edge.
2. **Tier 2 (Achievable with Slack)**: Individually feasible vehicles with `laxity > 2`, ordered by composite score (or deferred when `laxity >= 4` and `cheapFeasibleFutureSlots >= slotsNeeded + 2`).
3. **Tier 3 (Already-Infeasible Deadlines)**: Vehicles whose remaining energy exceeds what can be delivered in their remaining window (`laxity < 0` or `feasibleEnergyRemaining < remKwh`). Demoted below Tiers 1–2 so impossible deadlines never hijack capacity from achievable ones, while still receiving leftover capacity fairly.

```text
score = urgencyScore + fairnessScore + starvationScore + priorityScore - tariffPenalty
```
- **Urgency** (`urgencyWeight = 40`): `40 * 2.5` when `laxity <= 0` (Tier 1), `40 / (laxity + 1)` for Tier 2, `0` for Tier 3.
- **Fairness Deficit** (`fairnessWeight = 32`): `(1 - delivered_i / required_i) * 32`, lifting under-served vehicles.
- **Anti-Starvation** (`starvationWeight = 18`): `ln(1 + slotsWaited) * 18`, monotonically increasing while waiting.
- **Priority Tier** (`priorityWeight = 14`): `high = 1.5x`, `normal = 1.0x`, `low = 0.7x`.
- **Tariff Sensitivity** (`tariffWeight = 10`): Soft deferral in Tier 2 only when `laxity >= 4`, `currentTariff / minRemainingTariff >= 1.25`, and `cheapFeasibleFutureSlots >= slotsNeeded + 2`.
- **Deterministic Tie-Breaking**: `(deferForTariff asc, tier asc, laxity asc [Tier 1], score desc, departureSlot asc, arrivalSlot asc, id asc)`.

## 5. Quality Metrics & Feasibility-Aware Evaluation
- **Satisfaction Ratio**: `s_i = min(1, E_delivered,i / E_req,i)` for vehicles with `E_req,i > 0`.
- **Jain's Fairness Index**: `J = (sum s_i)^2 / (N * sum s_i^2)` over the `N` vehicles with positive energy demand (`1.0` = perfectly equal satisfaction).
- **Deadline Satisfaction (All) (%)**: Percentage of demand-bearing vehicles with `unmetEnergy <= 0.001 kWh`.
- **Individual Feasibility & Upper Bound**: A vehicle is `individuallyFeasible` if `E_req,i <= sum_{t in [a_i, d_i)} min(pMax_i, availableGridKw_t) * 0.25`. An aggregate energy-budget upper bound (`achievableDeadlinesUpperBound`) packs the smallest individually feasible demands into `sum_t min(ChargerCount * ChargerMaxPower, availableGridKw_t) * 0.25`. This is a rigorous upper bound (not an exact MIP proof).
- **Feasible-Demand Deadline Satisfaction (%)**: `vehiclesFullyCharged / individuallyFeasibleCount * 100`.
- **Charger Utilization (%)**: `sum_t activeChargers_t / (96 * ChargerCount) * 100`.

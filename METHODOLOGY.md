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

### Stage 2: Composite Priority Score
```text
score = urgencyScore + fairnessScore + starvationScore + priorityScore - tariffPenalty
```
- **Urgency** (`urgencyWeight = 40`): If `laxity <= 0`, `40 * 2.5 + |laxity|`; else `40 / (laxity + 1)`.
- **Fairness Deficit** (`fairnessWeight = 32`): `(1 - delivered_i / required_i) * 32`, lifting under-served vehicles.
- **Anti-Starvation** (`starvationWeight = 18`): `ln(1 + slotsWaited) * 18`, monotonically increasing while waiting so no vehicle is perpetually postponed.
- **Priority Tier** (`priorityWeight = 14`): `high = 1.5x`, `normal = 1.0x`, `low = 0.7x`.
- **Tariff Sensitivity** (`tariffWeight = 10`): If `laxity >= 4` slots and `currentTariff / minRemainingTariff >= 1.25`, the vehicle is softly deferred to a cheaper slot within its remaining window.
- **Deterministic Tie-Breaking**: `(score desc, departureSlot asc, arrivalSlot asc, id asc)`.

## 5. Quality Metrics
- **Satisfaction Ratio**: `s_i = min(1, E_delivered,i / E_req,i)` for vehicles with `E_req,i > 0`.
- **Jain's Fairness Index**: `J = (sum s_i)^2 / (N * sum s_i^2)` over the `N` vehicles with positive energy demand (`1.0` = perfectly equal satisfaction).
- **Deadline Satisfaction (%)**: Percentage of demand-bearing vehicles with `unmetEnergy <= 0.001 kWh`.
- **Charger Utilization (%)**: `sum_t activeChargers_t / (96 * ChargerCount) * 100`.

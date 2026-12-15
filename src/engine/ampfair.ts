import {
  AMPFAIR_CONFIG,
  EPSILON,
  PRIORITY_WEIGHTS,
  SLOT_HOURS,
  SLOTS_PER_DAY,
} from './constants';
import { allocateSlot, initRemainingEnergy } from './allocation';
import type { RawScheduleOutput } from './fifo';
import type { NormalizedVehicle, SiteConfig, SlotAllocation, SlotGridState } from './types';

interface ScoredVehicle {
  vehicle: NormalizedVehicle;
  /** 1 = Critical achievable (laxity 0..2), 2 = Achievable with slack, 3 = Already infeasible */
  tier: 1 | 2 | 3;
  score: number;
  laxitySlots: number;
  deferForTariff: boolean;
}

/**
 * AmpFair Two-Stage Deterministic Scheduler
 *
 * Stage 1 (Feasibility & Urgency):
 *   For each present, unfinished vehicle, compute remaining energy, remaining slots
 *   until departure, maximum deliverable power, and scheduling laxity:
 *     laxity = remainingSlots - ceil(remainingEnergy / (pMax * 0.25))
 *
 * Stage 2 (Prioritized & Fair Slot Allocation):
 *   Score each vehicle using:
 *     1. Deadline Urgency: inverse laxity (vehicles with laxity <= 0 get critical boost)
 *     2. Fairness Deficit: (1 - satisfactionRatio) so under-served vehicles catch up
 *     3. Anti-Starvation: log-scaled waiting slots since last charge
 *     4. Vehicle Priority: high (1.5x), normal (1.0x), low (0.7x)
 *     5. Tariff Sensitivity: soft deferral when current tariff is high relative to
 *        remaining window minimum AND vehicle has ample laxity (>= 4 slots).
 *
 * Deterministic tie-breaking: (score desc, departureSlot asc, arrivalSlot asc, id asc).
 */
export function runAmpFairScheduler(
  vehicles: NormalizedVehicle[],
  site: SiteConfig
): RawScheduleOutput {
  const remainingEnergy = initRemainingEnergy(vehicles);
  const slotsWaited = new Map<string, number>();
  for (const v of vehicles) {
    slotsWaited.set(v.id, 0);
  }

  const allocations: SlotAllocation[] = [];
  const slotStates: SlotGridState[] = [];
  let prevChargerByVehicle = new Map<string, number>();

  for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
    const currentTariff = site.tariffPerKwh[slot] ?? 0;

    // Stage 1: Identify present, unfinished vehicles and compute opportunity-aware feasibility/laxity
    const candidates: ScoredVehicle[] = [];

    for (const v of vehicles) {
      if (slot < v.arrivalSlot || slot >= v.departureSlot) continue;
      const remKwh = remainingEnergy.get(v.id) ?? 0;
      if (remKwh <= EPSILON) continue;

      const pMax = Math.min(v.maxChargePowerKw, site.chargerMaxPowerKw);
      const energyPerSlot = Math.max(EPSILON, pMax * SLOT_HOURS);
      const slotsNeeded = Math.ceil((remKwh - EPSILON) / energyPerSlot);

      // Count only feasible slots where grid headroom > 0, and find minimum future tariff
      let feasibleSlotsRemaining = 0;
      let feasibleEnergyRemaining = 0;
      let minRemainingTariff = currentTariff;
      for (let s = slot; s < v.departureSlot; s++) {
        const availKw = Math.max(0, site.gridLimitKw - (site.baseLoadKw[s] ?? 0));
        if (availKw > EPSILON) {
          feasibleSlotsRemaining++;
          feasibleEnergyRemaining += Math.min(pMax, availKw) * SLOT_HOURS;
        }
        if (s > slot) {
          const tVal = site.tariffPerKwh[s] ?? currentTariff;
          if (tVal < minRemainingTariff) {
            minRemainingTariff = tVal;
          }
        }
      }

      const laxitySlots = feasibleSlotsRemaining - slotsNeeded;
      const isIndividuallyAchievable =
        laxitySlots >= 0 && feasibleEnergyRemaining + EPSILON >= remKwh;

      const tier: 1 | 2 | 3 = !isIndividuallyAchievable
        ? 3
        : laxitySlots <= 2
          ? 1
          : 2;

      // Stage 2: Composite deterministic score
      const urgencyScore =
        tier === 3
          ? 0
          : laxitySlots <= 0
            ? AMPFAIR_CONFIG.urgencyWeight * 2.5
            : AMPFAIR_CONFIG.urgencyWeight / (laxitySlots + 1);

      const deliveredKwh = Math.max(0, v.energyRequiredKwh - remKwh);
      const satisfactionRatio =
        v.energyRequiredKwh > EPSILON ? deliveredKwh / v.energyRequiredKwh : 1;
      const fairnessScore = (1 - satisfactionRatio) * AMPFAIR_CONFIG.fairnessWeight;

      const waited = slotsWaited.get(v.id) ?? 0;
      const starvationScore =
        Math.log1p(waited) * AMPFAIR_CONFIG.starvationWeight;

      const priorityScore =
        PRIORITY_WEIGHTS[v.priority] * AMPFAIR_CONFIG.priorityWeight;

      // Only defer for tariff if in Tier 2 and there are enough cheap feasible future slots
      const tariffRatio =
        minRemainingTariff > EPSILON ? currentTariff / minRemainingTariff : 1;
      let cheapFeasibleFutureSlots = 0;
      if (
        tier === 2 &&
        laxitySlots >= AMPFAIR_CONFIG.tariffDeferralMinLaxitySlots &&
        tariffRatio >= AMPFAIR_CONFIG.tariffDeferralRatioThreshold
      ) {
        for (let s = slot + 1; s < v.departureSlot; s++) {
          const availKw = Math.max(0, site.gridLimitKw - (site.baseLoadKw[s] ?? 0));
          const tVal = site.tariffPerKwh[s] ?? currentTariff;
          if (availKw > EPSILON && tVal <= minRemainingTariff * 1.15) {
            cheapFeasibleFutureSlots++;
          }
        }
      }

      const deferForTariff =
        tier === 2 &&
        laxitySlots >= AMPFAIR_CONFIG.tariffDeferralMinLaxitySlots &&
        tariffRatio >= AMPFAIR_CONFIG.tariffDeferralRatioThreshold &&
        cheapFeasibleFutureSlots >= slotsNeeded + 2;

      const tariffPenalty = deferForTariff
        ? AMPFAIR_CONFIG.tariffWeight * Math.min(3, tariffRatio - 1)
        : 0;

      const score =
        urgencyScore +
        fairnessScore +
        starvationScore +
        priorityScore -
        tariffPenalty;

      candidates.push({
        vehicle: v,
        tier,
        score,
        laxitySlots,
        deferForTariff,
      });
    }

    // Sort: non-deferred ahead of deferred, then Tier 1 -> Tier 2 -> Tier 3.
    // Within Tier 1 (critical achievable), protect earliest-expiring/least-laxity deadlines first.
    candidates.sort((a, b) => {
      if (a.deferForTariff !== b.deferForTariff) {
        return a.deferForTariff ? 1 : -1;
      }
      if (a.tier !== b.tier) {
        return a.tier - b.tier;
      }
      if (a.tier === 1 && a.laxitySlots !== b.laxitySlots) {
        return a.laxitySlots - b.laxitySlots;
      }
      if (Math.abs(b.score - a.score) > 1e-9) {
        return b.score - a.score;
      }
      if (a.vehicle.departureSlot !== b.vehicle.departureSlot) {
        return a.vehicle.departureSlot - b.vehicle.departureSlot;
      }
      if (a.vehicle.arrivalSlot !== b.vehicle.arrivalSlot) {
        return a.vehicle.arrivalSlot - b.vehicle.arrivalSlot;
      }
      return a.vehicle.id.localeCompare(b.vehicle.id);
    });

    // Only allocate non-deferred vehicles if they would otherwise be deferred for tariff
    // while still having plenty of laxity, UNLESS we want to avoid wasting cheap/free capacity?
    // Keeping deferForTariff vehicles out of high-tariff slots when laxity >= 4 slots
    // genuinely reduces cost while guaranteeing they still have >= 4 slack slots left.
    const eligibleVehicles = candidates
      .filter((c) => !c.deferForTariff)
      .map((c) => c.vehicle);

    const outcome = allocateSlot(
      slot,
      eligibleVehicles,
      remainingEnergy,
      prevChargerByVehicle,
      site
    );

    const chargedIds = new Set(outcome.allocations.map((a) => a.vehicleId));
    for (const c of candidates) {
      if (chargedIds.has(c.vehicle.id)) {
        slotsWaited.set(c.vehicle.id, 0);
      } else {
        slotsWaited.set(c.vehicle.id, (slotsWaited.get(c.vehicle.id) ?? 0) + 1);
      }
    }

    allocations.push(...outcome.allocations);
    slotStates.push(outcome.slotState);
    prevChargerByVehicle = outcome.chargerByVehicle;
  }

  return { allocations, slotStates };
}

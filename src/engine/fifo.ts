import { EPSILON, SLOTS_PER_DAY } from './constants';
import { allocateSlot, initRemainingEnergy } from './allocation';
import type {
  NormalizedVehicle,
  SiteConfig,
  SlotAllocation,
  SlotGridState,
} from './types';

export interface RawScheduleOutput {
  allocations: SlotAllocation[];
  slotStates: SlotGridState[];
}

/**
 * First-In-First-Out (FIFO) baseline scheduler.
 *
 * Orders present, unfinished vehicles strictly by arrival time (earliest arrival first),
 * with deterministic tie-breaking by departure time and vehicle ID.
 * Does not consider urgency, fairness, tariff, or priority.
 */
export function runFifoScheduler(
  vehicles: NormalizedVehicle[],
  site: SiteConfig
): RawScheduleOutput {
  const remainingEnergy = initRemainingEnergy(vehicles);
  const allocations: SlotAllocation[] = [];
  const slotStates: SlotGridState[] = [];
  let prevChargerByVehicle = new Map<string, number>();

  // Pre-sort once by FIFO order: arrivalSlot asc, departureSlot asc, id asc
  const fifoOrder = [...vehicles].sort((a, b) => {
    if (a.arrivalSlot !== b.arrivalSlot) return a.arrivalSlot - b.arrivalSlot;
    if (a.departureSlot !== b.departureSlot) return a.departureSlot - b.departureSlot;
    return a.id.localeCompare(b.id);
  });

  for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
    const activeCandidates = fifoOrder.filter((v) => {
      if (slot < v.arrivalSlot || slot >= v.departureSlot) return false;
      const rem = remainingEnergy.get(v.id) ?? 0;
      return rem > EPSILON;
    });

    const outcome = allocateSlot(
      slot,
      activeCandidates,
      remainingEnergy,
      prevChargerByVehicle,
      site
    );

    allocations.push(...outcome.allocations);
    slotStates.push(outcome.slotState);
    prevChargerByVehicle = outcome.chargerByVehicle;
  }

  return { allocations, slotStates };
}

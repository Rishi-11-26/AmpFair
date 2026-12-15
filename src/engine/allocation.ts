import { EPSILON, SLOT_HOURS, SLOTS_PER_DAY } from './constants';
import { formatSlotToTime } from './time';
import type {
  NormalizedVehicle,
  SiteConfig,
  SlotAllocation,
  SlotGridState,
} from './types';

export interface SlotAllocationOutcome {
  allocations: SlotAllocation[];
  slotState: SlotGridState;
  chargerByVehicle: Map<string, number>;
}

/**
 * Allocates power and chargers for a single 15-minute slot `t` given an ordered list
 * of candidate vehicles. Enforces all hard physical and grid constraints.
 */
export function allocateSlot(
  slot: number,
  orderedCandidates: NormalizedVehicle[],
  remainingEnergy: Map<string, number>,
  prevChargerByVehicle: Map<string, number>,
  site: SiteConfig
): SlotAllocationOutcome {
  const baseLoadKw = site.baseLoadKw[slot] ?? 0;
  const tariffPerKwh = site.tariffPerKwh[slot] ?? 0;
  const availableGridKw = Math.max(0, site.gridLimitKw - baseLoadKw);

  let remainingGridKw = availableGridKw;
  const usedChargers = new Set<number>();
  const chargerByVehicle = new Map<string, number>();
  const allocations: SlotAllocation[] = [];

  // First pass: determine which candidates can get power & preserve charger continuity
  const selected: Array<{ vehicle: NormalizedVehicle; powerKw: number }> = [];

  for (const vehicle of orderedCandidates) {
    if (selected.length >= site.chargerCount) break;
    if (remainingGridKw <= EPSILON) break;

    const remKwh = remainingEnergy.get(vehicle.id) ?? 0;
    if (remKwh <= EPSILON) continue;

    // Hard boundary check
    if (slot < vehicle.arrivalSlot || slot >= vehicle.departureSlot) continue;

    const maxAllowedPower = Math.min(vehicle.maxChargePowerKw, site.chargerMaxPowerKw);
    const maxNeededPower = remKwh / SLOT_HOURS;
    const powerKw = Math.min(maxAllowedPower, maxNeededPower, remainingGridKw);

    if (powerKw <= EPSILON) continue;

    selected.push({ vehicle, powerKw });
    remainingGridKw -= powerKw;
  }

  // Reserve previous chargers for continuing vehicles
  for (const { vehicle } of selected) {
    const prevCharger = prevChargerByVehicle.get(vehicle.id);
    if (prevCharger !== undefined && prevCharger >= 0 && prevCharger < site.chargerCount && !usedChargers.has(prevCharger)) {
      usedChargers.add(prevCharger);
      chargerByVehicle.set(vehicle.id, prevCharger);
    }
  }

  // Assign lowest available charger index to newly plugged-in vehicles
  let nextFreeCharger = 0;
  for (const { vehicle, powerKw } of selected) {
    let chargerIndex = chargerByVehicle.get(vehicle.id);
    if (chargerIndex === undefined) {
      while (usedChargers.has(nextFreeCharger) && nextFreeCharger < site.chargerCount) {
        nextFreeCharger++;
      }
      chargerIndex = nextFreeCharger;
      usedChargers.add(chargerIndex);
      chargerByVehicle.set(vehicle.id, chargerIndex);
    }

    const energyKwh = powerKw * SLOT_HOURS;
    const cost = energyKwh * tariffPerKwh;

    allocations.push({
      slot,
      vehicleId: vehicle.id,
      chargerIndex,
      powerKw,
      energyKwh,
      tariffPerKwh,
      cost,
    });

    const prevRem = remainingEnergy.get(vehicle.id) ?? 0;
    remainingEnergy.set(vehicle.id, Math.max(0, prevRem - energyKwh));
  }

  const chargingLoadKw = allocations.reduce((sum, a) => sum + a.powerKw, 0);
  const totalLoadKw = baseLoadKw + chargingLoadKw;

  // Determine whether grid or charger capacity constrained waiting demand
  const unfinishedPresentCount = orderedCandidates.filter((v) => {
    const rem = remainingEnergy.get(v.id) ?? 0;
    return rem > EPSILON && slot >= v.arrivalSlot && slot < v.departureSlot;
  }).length;

  const slotState: SlotGridState = {
    slot,
    timeLabel: formatSlotToTime(slot),
    baseLoadKw,
    chargingLoadKw,
    totalLoadKw,
    gridLimitKw: site.gridLimitKw,
    availableGridKw,
    activeChargers: allocations.length,
    chargerCount: site.chargerCount,
    tariffPerKwh,
    isGridConstrained: unfinishedPresentCount > 0 && remainingGridKw <= EPSILON,
    isChargerConstrained: unfinishedPresentCount > 0 && allocations.length >= site.chargerCount,
  };

  return {
    allocations,
    slotState,
    chargerByVehicle,
  };
}

export function initRemainingEnergy(vehicles: NormalizedVehicle[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const v of vehicles) {
    map.set(v.id, v.energyRequiredKwh);
  }
  return map;
}

export function createEmptySlotStates(site: SiteConfig): SlotGridState[] {
  const states: SlotGridState[] = [];
  for (let s = 0; s < SLOTS_PER_DAY; s++) {
    const baseLoadKw = site.baseLoadKw[s] ?? 0;
    states.push({
      slot: s,
      timeLabel: formatSlotToTime(s),
      baseLoadKw,
      chargingLoadKw: 0,
      totalLoadKw: baseLoadKw,
      gridLimitKw: site.gridLimitKw,
      availableGridKw: Math.max(0, site.gridLimitKw - baseLoadKw),
      activeChargers: 0,
      chargerCount: site.chargerCount,
      tariffPerKwh: site.tariffPerKwh[s] ?? 0,
      isGridConstrained: false,
      isChargerConstrained: false,
    });
  }
  return states;
}

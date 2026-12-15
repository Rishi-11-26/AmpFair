import { EPSILON, SLOT_HOURS, SLOT_MINUTES, SLOTS_PER_DAY } from './constants';
import { explainVehicle } from './explanations';
import type { RawScheduleOutput } from './fifo';
import type {
  ChargingSession,
  NormalizedVehicle,
  ScheduleMetrics,
  SiteConfig,
  SlotAllocation,
  VehicleScheduleSummary,
} from './types';

function buildSessions(vehicleAllocations: SlotAllocation[]): ChargingSession[] {
  if (vehicleAllocations.length === 0) return [];
  const sorted = [...vehicleAllocations].sort((a, b) => a.slot - b.slot);
  const sessions: ChargingSession[] = [];

  let current: {
    vehicleId: string;
    chargerIndex: number;
    startSlot: number;
    endSlot: number;
    energyKwh: number;
    powerSum: number;
    peakPowerKw: number;
    slotCount: number;
    cost: number;
  } | null = null;

  for (const a of sorted) {
    if (
      current &&
      a.chargerIndex === current.chargerIndex &&
      a.slot === current.endSlot
    ) {
      current.endSlot = a.slot + 1;
      current.energyKwh += a.energyKwh;
      current.powerSum += a.powerKw;
      current.peakPowerKw = Math.max(current.peakPowerKw, a.powerKw);
      current.slotCount += 1;
      current.cost += a.cost;
    } else {
      if (current) {
        sessions.push({
          vehicleId: current.vehicleId,
          chargerIndex: current.chargerIndex,
          startSlot: current.startSlot,
          endSlot: current.endSlot,
          energyKwh: current.energyKwh,
          avgPowerKw: current.powerSum / current.slotCount,
          peakPowerKw: current.peakPowerKw,
          cost: current.cost,
        });
      }
      current = {
        vehicleId: a.vehicleId,
        chargerIndex: a.chargerIndex,
        startSlot: a.slot,
        endSlot: a.slot + 1,
        energyKwh: a.energyKwh,
        powerSum: a.powerKw,
        peakPowerKw: a.powerKw,
        slotCount: 1,
        cost: a.cost,
      };
    }
  }

  if (current) {
    sessions.push({
      vehicleId: current.vehicleId,
      chargerIndex: current.chargerIndex,
      startSlot: current.startSlot,
      endSlot: current.endSlot,
      energyKwh: current.energyKwh,
      avgPowerKw: current.powerSum / current.slotCount,
      peakPowerKw: current.peakPowerKw,
      cost: current.cost,
    });
  }

  return sessions;
}

export function computeVehicleSummariesAndMetrics(
  vehicles: NormalizedVehicle[],
  site: SiteConfig,
  raw: RawScheduleOutput,
  strategy: 'fifo' | 'ampfair'
): { vehicleSummaries: VehicleScheduleSummary[]; metrics: ScheduleMetrics } {
  const allocsByVehicle = new Map<string, SlotAllocation[]>();
  for (const a of raw.allocations) {
    const list = allocsByVehicle.get(a.vehicleId);
    if (list) list.push(a);
    else allocsByVehicle.set(a.vehicleId, [a]);
  }

  const vehicleSummaries: VehicleScheduleSummary[] = vehicles.map((v) => {
    const vAllocs = allocsByVehicle.get(v.id) ?? [];
    const sessions = buildSessions(vAllocs);
    const energyDeliveredKwh = vAllocs.reduce((sum, a) => sum + a.energyKwh, 0);
    const unmetEnergyKwh = Math.max(0, v.energyRequiredKwh - energyDeliveredKwh);
    const satisfactionRatio =
      v.energyRequiredKwh > EPSILON
        ? Math.min(1, energyDeliveredKwh / v.energyRequiredKwh)
        : 1;
    const deadlineMet = unmetEnergyKwh <= 1e-3;
    let maxIndivKwh = 0;
    const pMax = Math.min(v.maxChargePowerKw, site.chargerMaxPowerKw);
    for (let s = v.arrivalSlot; s < v.departureSlot; s++) {
      const availKw = Math.max(0, site.gridLimitKw - (site.baseLoadKw[s] ?? 0));
      maxIndivKwh += Math.min(pMax, availKw) * SLOT_HOURS;
    }
    const individuallyFeasible =
      v.energyRequiredKwh <= EPSILON || maxIndivKwh + EPSILON >= v.energyRequiredKwh;
    const finalSocPct = Math.min(
      100,
      v.initialSocPct + (energyDeliveredKwh / v.batteryCapacityKwh) * 100
    );

    const firstChargeSlot = sessions.length > 0 ? sessions[0]!.startSlot : null;
    const lastChargeSlot =
      sessions.length > 0 ? sessions[sessions.length - 1]!.endSlot - 1 : null;

    let waitingSlots = 0;
    if (v.energyRequiredKwh > EPSILON) {
      waitingSlots =
        firstChargeSlot !== null
          ? firstChargeSlot - v.arrivalSlot
          : v.departureSlot - v.arrivalSlot;
    }
    const waitingMinutes = waitingSlots * SLOT_MINUTES;
    const totalCost = vAllocs.reduce((sum, a) => sum + a.cost, 0);

    const explanation = explainVehicle(
      v,
      site,
      raw.slotStates,
      sessions,
      energyDeliveredKwh,
      unmetEnergyKwh,
      waitingSlots,
      strategy
    );

    return {
      vehicleId: v.id,
      name: v.name,
      priority: v.priority,
      arrivalSlot: v.arrivalSlot,
      departureSlot: v.departureSlot,
      batteryCapacityKwh: v.batteryCapacityKwh,
      initialSocPct: v.initialSocPct,
      targetSocPct: v.targetSocPct,
      finalSocPct,
      energyRequiredKwh: v.energyRequiredKwh,
      energyDeliveredKwh,
      unmetEnergyKwh,
      satisfactionRatio,
      deadlineMet,
      individuallyFeasible,
      firstChargeSlot,
      lastChargeSlot,
      waitingSlots,
      waitingMinutes,
      totalCost,
      sessions,
      explanation,
    };
  });

  const totalEnergyRequiredKwh = vehicleSummaries.reduce(
    (s, v) => s + v.energyRequiredKwh,
    0
  );
  const totalEnergyDeliveredKwh = vehicleSummaries.reduce(
    (s, v) => s + v.energyDeliveredKwh,
    0
  );
  const totalUnmetEnergyKwh = vehicleSummaries.reduce(
    (s, v) => s + v.unmetEnergyKwh,
    0
  );

  const demandVehicles = vehicleSummaries.filter(
    (v) => v.energyRequiredKwh > EPSILON
  );
  const feasibleDemandVehicles = demandVehicles.filter((v) => v.individuallyFeasible);
  const individuallyFeasibleCount = feasibleDemandVehicles.length;
  const infeasibleVehiclesCount = demandVehicles.length - individuallyFeasibleCount;

  // Rigorous energy-budget upper bound on achievable deadlines
  let siteMaxEnergyKwh = 0;
  const totalChargerPowerCap = site.chargerCount * site.chargerMaxPowerKw;
  for (let s = 0; s < SLOTS_PER_DAY; s++) {
    const availKw = Math.max(0, site.gridLimitKw - (site.baseLoadKw[s] ?? 0));
    siteMaxEnergyKwh += Math.min(totalChargerPowerCap, availKw) * SLOT_HOURS;
  }
  const sortedFeasibleReqs = feasibleDemandVehicles
    .map((v) => v.energyRequiredKwh)
    .sort((a, b) => a - b);
  let budgetLeft = siteMaxEnergyKwh;
  let achievableDeadlinesUpperBound = 0;
  for (const req of sortedFeasibleReqs) {
    if (budgetLeft + EPSILON >= req) {
      budgetLeft -= req;
      achievableDeadlinesUpperBound++;
    } else {
      break;
    }
  }

  const vehiclesFullyCharged = demandVehicles.filter((v) => v.deadlineMet).length;
  const deadlineSatisfactionPct =
    demandVehicles.length > 0
      ? (vehiclesFullyCharged / demandVehicles.length) * 100
      : 100;
  const feasibleDeadlineSatisfactionPct =
    individuallyFeasibleCount > 0
      ? (vehiclesFullyCharged / individuallyFeasibleCount) * 100
      : 100;

  const averageWaitingMinutes =
    demandVehicles.length > 0
      ? demandVehicles.reduce((s, v) => s + v.waitingMinutes, 0) /
        demandVehicles.length
      : 0;

  const peakGridDemandKw = raw.slotStates.reduce(
    (max, st) => Math.max(max, st.totalLoadKw),
    0
  );
  const peakChargingDemandKw = raw.slotStates.reduce(
    (max, st) => Math.max(max, st.chargingLoadKw),
    0
  );
  const gridUtilizationPct =
    site.gridLimitKw > EPSILON ? (peakGridDemandKw / site.gridLimitKw) * 100 : 0;

  const estimatedCost = raw.allocations.reduce((s, a) => s + a.cost, 0);

  const totalChargerSlotsUsed = raw.slotStates.reduce(
    (s, st) => s + st.activeChargers,
    0
  );
  const totalChargerSlotsAvailable = SLOTS_PER_DAY * site.chargerCount;
  const chargerUtilizationPct =
    totalChargerSlotsAvailable > 0
      ? (totalChargerSlotsUsed / totalChargerSlotsAvailable) * 100
      : 0;

  // Jain's Fairness Index over vehicles with positive energy demand
  let jainsFairnessIndex = 1;
  if (demandVehicles.length > 0) {
    const sumSat = demandVehicles.reduce((s, v) => s + v.satisfactionRatio, 0);
    const sumSatSq = demandVehicles.reduce(
      (s, v) => s + v.satisfactionRatio * v.satisfactionRatio,
      0
    );
    jainsFairnessIndex =
      sumSatSq > EPSILON
        ? (sumSat * sumSat) / (demandVehicles.length * sumSatSq)
        : 1;
  }

  // Sanity: keep unused SLOT_HOURS import check clean
  void SLOT_HOURS;

  return {
    vehicleSummaries,
    metrics: {
      totalEnergyRequiredKwh,
      totalEnergyDeliveredKwh,
      totalUnmetEnergyKwh,
      vehiclesCount: vehicleSummaries.length,
      vehiclesWithDemandCount: demandVehicles.length,
      individuallyFeasibleCount,
      infeasibleVehiclesCount,
      achievableDeadlinesUpperBound,
      vehiclesFullyCharged,
      deadlineSatisfactionPct,
      feasibleDeadlineSatisfactionPct,
      averageWaitingMinutes,
      peakGridDemandKw,
      peakChargingDemandKw,
      gridUtilizationPct,
      estimatedCost,
      chargerUtilizationPct,
      jainsFairnessIndex,
    },
  };
}

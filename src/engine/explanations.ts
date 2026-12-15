import { EPSILON, SLOT_HOURS, SLOT_MINUTES } from './constants';
import { formatSlotToTime } from './time';
import type {
  ChargingSession,
  NormalizedVehicle,
  SiteConfig,
  SlotGridState,
  StrategyId,
  VehicleExplanation,
} from './types';

export function explainVehicle(
  vehicle: NormalizedVehicle,
  site: SiteConfig,
  slotStates: SlotGridState[],
  sessions: ChargingSession[],
  deliveredKwh: number,
  unmetKwh: number,
  waitingSlots: number,
  strategy: StrategyId
): VehicleExplanation {
  if (vehicle.energyRequiredKwh <= EPSILON) {
    return {
      vehicleId: vehicle.id,
      summary: 'Already at or above target SoC (0.0 kWh required).',
      startReason: 'No charging session needed.',
      deadlineStatus: 'Target satisfied on arrival.',
      bottleneckReason: null,
      primaryBottleneck: 'zero-demand',
    };
  }

  const windowSlots = vehicle.departureSlot - vehicle.arrivalSlot;
  const maxPowerKw = Math.min(vehicle.maxChargePowerKw, site.chargerMaxPowerKw);
  const theoreticalMaxKwh = windowSlots * maxPowerKw * SLOT_HOURS;

  let gridConstrainedSlots = 0;
  let chargerConstrainedSlots = 0;
  let zeroGridSlots = 0;

  for (let s = vehicle.arrivalSlot; s < vehicle.departureSlot; s++) {
    const st = slotStates[s];
    if (!st) continue;
    if (st.availableGridKw <= EPSILON) zeroGridSlots++;
    if (st.isGridConstrained) gridConstrainedSlots++;
    if (st.isChargerConstrained) chargerConstrainedSlots++;
  }

  const firstSession = sessions[0];
  let startReason = '';
  if (!firstSession) {
    startReason = `Did not receive any charging slots between ${formatSlotToTime(vehicle.arrivalSlot)} and ${formatSlotToTime(vehicle.departureSlot)}.`;
  } else if (waitingSlots === 0) {
    startReason = `Started immediately on arrival at ${formatSlotToTime(firstSession.startSlot)} (Charger #${firstSession.chargerIndex + 1}).`;
  } else {
    const waitMin = waitingSlots * SLOT_MINUTES;
    startReason =
      strategy === 'fifo'
        ? `Waited ${waitMin} min until ${formatSlotToTime(firstSession.startSlot)} behind earlier-arriving vehicles in the FIFO queue.`
        : `Started at ${formatSlotToTime(firstSession.startSlot)} after ${waitMin} min (scheduled by deadline urgency, fairness, and tariff window).`;
  }

  const deadlineMet = unmetKwh <= 1e-3;
  const deadlineStatus = deadlineMet
    ? `Met target ${vehicle.targetSocPct}% SoC (${deliveredKwh.toFixed(1)} kWh) before ${formatSlotToTime(vehicle.departureSlot)}.`
    : `Missed target by ${unmetKwh.toFixed(1)} kWh (delivered ${deliveredKwh.toFixed(1)} of ${vehicle.energyRequiredKwh.toFixed(1)} kWh by ${formatSlotToTime(vehicle.departureSlot)}).`;

  let primaryBottleneck: VehicleExplanation['primaryBottleneck'] = 'none';
  let bottleneckReason: string | null = null;

  if (!deadlineMet) {
    if (theoreticalMaxKwh + EPSILON < vehicle.energyRequiredKwh) {
      primaryBottleneck = 'window';
      bottleneckReason = `Physically infeasible window: at max ${maxPowerKw.toFixed(1)} kW over ${(windowSlots * SLOT_HOURS).toFixed(2)}h, at most ${theoreticalMaxKwh.toFixed(1)} kWh can be delivered (vs. ${vehicle.energyRequiredKwh.toFixed(1)} kWh needed).`;
    } else if (gridConstrainedSlots >= chargerConstrainedSlots && gridConstrainedSlots > 0) {
      primaryBottleneck = 'grid';
      bottleneckReason = `Shared grid capacity constrained delivery during ${gridConstrainedSlots} of ${windowSlots} parked slots${zeroGridSlots > 0 ? ` (${zeroGridSlots} slots had zero headroom above base load)` : ''}.`;
    } else if (chargerConstrainedSlots > 0) {
      primaryBottleneck = 'charger';
      bottleneckReason = `All ${site.chargerCount} chargers were occupied by competing vehicles during ${chargerConstrainedSlots} of ${windowSlots} parked slots.`;
    } else {
      primaryBottleneck = 'power';
      bottleneckReason = `Charging was deferred or capped by power/tariff constraints within the ${formatSlotToTime(vehicle.arrivalSlot)}–${formatSlotToTime(vehicle.departureSlot)} window.`;
    }
  }

  const summary = deadlineMet
    ? `Fully charged (${deliveredKwh.toFixed(1)} kWh across ${sessions.length} session${sessions.length === 1 ? '' : 's'}).`
    : deliveredKwh <= 1e-3
      ? `Uncharged (0% of ${vehicle.energyRequiredKwh.toFixed(1)} kWh delivered).`
      : `Partially charged (${((deliveredKwh / vehicle.energyRequiredKwh) * 100).toFixed(0)}% of ${vehicle.energyRequiredKwh.toFixed(1)} kWh).`;

  return {
    vehicleId: vehicle.id,
    summary,
    startReason,
    deadlineStatus,
    bottleneckReason,
    primaryBottleneck,
  };
}

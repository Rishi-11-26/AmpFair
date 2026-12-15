import { LIMITS, SLOTS_PER_DAY } from './constants';
import { parseTimeToSlot } from './time';
import type {
  NormalizedVehicle,
  ScenarioInput,
  ValidationIssue,
  ValidationResult,
  VehicleInput,
} from './types';

export function validateScenario(scenario: ScenarioInput): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const { site, vehicles } = scenario;

  if (!Number.isInteger(site.chargerCount) || site.chargerCount < LIMITS.minChargers || site.chargerCount > LIMITS.maxChargers) {
    errors.push({
      field: 'site.chargerCount',
      message: `Charger count must be an integer between ${LIMITS.minChargers} and ${LIMITS.maxChargers}.`,
      severity: 'error',
    });
  }

  if (!Number.isFinite(site.chargerMaxPowerKw) || site.chargerMaxPowerKw < LIMITS.minPowerKw || site.chargerMaxPowerKw > LIMITS.maxPowerKw) {
    errors.push({
      field: 'site.chargerMaxPowerKw',
      message: `Charger max power must be between ${LIMITS.minPowerKw} and ${LIMITS.maxPowerKw} kW.`,
      severity: 'error',
    });
  }

  if (!Number.isFinite(site.gridLimitKw) || site.gridLimitKw < LIMITS.minGridKw || site.gridLimitKw > LIMITS.maxGridKw) {
    errors.push({
      field: 'site.gridLimitKw',
      message: `Grid import limit must be between ${LIMITS.minGridKw} and ${LIMITS.maxGridKw} kW.`,
      severity: 'error',
    });
  }

  if (site.baseLoadKw.length !== SLOTS_PER_DAY) {
    errors.push({
      field: 'site.baseLoadKw',
      message: `Base load profile must contain exactly ${SLOTS_PER_DAY} 15-minute slots.`,
      severity: 'error',
    });
  } else {
    let baseLoadExceedsGrid = false;
    for (let s = 0; s < SLOTS_PER_DAY; s++) {
      const val = site.baseLoadKw[s];
      if (val === undefined || !Number.isFinite(val) || val < 0) {
        errors.push({
          field: 'site.baseLoadKw',
          message: `Base load at slot ${s} must be a non-negative number.`,
          severity: 'error',
        });
        break;
      }
      if (val > site.gridLimitKw) {
        baseLoadExceedsGrid = true;
      }
    }
    if (baseLoadExceedsGrid) {
      warnings.push({
        field: 'site.baseLoadKw',
        message: 'Base load exceeds grid import limit in one or more slots; zero EV charging capacity will be available during those slots.',
        severity: 'warning',
      });
    }
  }

  if (site.tariffPerKwh.length !== SLOTS_PER_DAY) {
    errors.push({
      field: 'site.tariffPerKwh',
      message: `Tariff profile must contain exactly ${SLOTS_PER_DAY} 15-minute slots.`,
      severity: 'error',
    });
  } else {
    for (let s = 0; s < SLOTS_PER_DAY; s++) {
      const val = site.tariffPerKwh[s];
      if (val === undefined || !Number.isFinite(val) || val < 0) {
        errors.push({
          field: 'site.tariffPerKwh',
          message: `Tariff at slot ${s} must be a non-negative number.`,
          severity: 'error',
        });
        break;
      }
    }
  }

  if (vehicles.length > LIMITS.maxVehicles) {
    errors.push({
      field: 'vehicles',
      message: `Too many vehicles (${vehicles.length}). Maximum supported is ${LIMITS.maxVehicles}.`,
      severity: 'error',
    });
  }

  const seenIds = new Set<string>();
  for (const v of vehicles) {
    if (!v.id.trim()) {
      errors.push({ field: 'vehicle.id', vehicleId: v.id, message: 'Vehicle ID cannot be empty.', severity: 'error' });
    } else if (seenIds.has(v.id)) {
      errors.push({ field: 'vehicle.id', vehicleId: v.id, message: `Duplicate vehicle ID "${v.id}".`, severity: 'error' });
    }
    seenIds.add(v.id);

    if (!v.name.trim()) {
      errors.push({ field: 'vehicle.name', vehicleId: v.id, message: 'Vehicle name cannot be empty.', severity: 'error' });
    }

    const arrivalSlot = parseTimeToSlot(v.arrivalTime);
    const departureSlot = parseTimeToSlot(v.departureTime);
    if (arrivalSlot === null || arrivalSlot >= SLOTS_PER_DAY) {
      errors.push({
        field: 'vehicle.arrivalTime',
        vehicleId: v.id,
        message: `${v.name || v.id}: Arrival time must be in 15-minute increments (00:00–23:45).`,
        severity: 'error',
      });
    }
    if (departureSlot === null || departureSlot <= 0) {
      errors.push({
        field: 'vehicle.departureTime',
        vehicleId: v.id,
        message: `${v.name || v.id}: Departure time must be in 15-minute increments (00:15–24:00).`,
        severity: 'error',
      });
    }
    if (arrivalSlot !== null && departureSlot !== null && departureSlot <= arrivalSlot) {
      errors.push({
        field: 'vehicle.departureTime',
        vehicleId: v.id,
        message: `${v.name || v.id}: Departure time (${v.departureTime}) must be after arrival time (${v.arrivalTime}).`,
        severity: 'error',
      });
    }

    if (!Number.isFinite(v.batteryCapacityKwh) || v.batteryCapacityKwh < LIMITS.minBatteryKwh || v.batteryCapacityKwh > LIMITS.maxBatteryKwh) {
      errors.push({
        field: 'vehicle.batteryCapacityKwh',
        vehicleId: v.id,
        message: `${v.name || v.id}: Battery capacity must be between ${LIMITS.minBatteryKwh} and ${LIMITS.maxBatteryKwh} kWh.`,
        severity: 'error',
      });
    }

    if (!Number.isFinite(v.initialSocPct) || v.initialSocPct < 0 || v.initialSocPct > 100) {
      errors.push({
        field: 'vehicle.initialSocPct',
        vehicleId: v.id,
        message: `${v.name || v.id}: Initial SoC must be between 0% and 100%.`,
        severity: 'error',
      });
    }

    if (!Number.isFinite(v.targetSocPct) || v.targetSocPct < 0 || v.targetSocPct > 100) {
      errors.push({
        field: 'vehicle.targetSocPct',
        vehicleId: v.id,
        message: `${v.name || v.id}: Target SoC must be between 0% and 100%.`,
        severity: 'error',
      });
    }

    if (v.targetSocPct < v.initialSocPct) {
      errors.push({
        field: 'vehicle.targetSocPct',
        vehicleId: v.id,
        message: `${v.name || v.id}: Target SoC (${v.targetSocPct}%) cannot be less than Initial SoC (${v.initialSocPct}%).`,
        severity: 'error',
      });
    }

    if (!Number.isFinite(v.maxChargePowerKw) || v.maxChargePowerKw < LIMITS.minPowerKw || v.maxChargePowerKw > LIMITS.maxPowerKw) {
      errors.push({
        field: 'vehicle.maxChargePowerKw',
        vehicleId: v.id,
        message: `${v.name || v.id}: Max charging power must be between ${LIMITS.minPowerKw} and ${LIMITS.maxPowerKw} kW.`,
        severity: 'error',
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function normalizeVehicle(v: VehicleInput): NormalizedVehicle {
  const arrivalSlot = parseTimeToSlot(v.arrivalTime);
  const departureSlot = parseTimeToSlot(v.departureTime);
  if (arrivalSlot === null || departureSlot === null) {
    throw new Error(`Invalid time window for vehicle ${v.id}: ${v.arrivalTime} - ${v.departureTime}`);
  }
  const energyRequiredKwh = Math.max(0, (v.batteryCapacityKwh * (v.targetSocPct - v.initialSocPct)) / 100);
  return {
    ...v,
    arrivalSlot,
    departureSlot,
    energyRequiredKwh,
  };
}

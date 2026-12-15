import { expect } from 'vitest';
import {
  parseTimeToSlot,
  type ScenarioInput,
  type StrategyResult,
} from '../engine';

/**
 * Independent invariant verifier (Phase 5D):
 * Recomputes all constraints from raw allocations & scenario inputs
 * without relying on engine's internal allocation or metric helpers.
 */
export function verifyScheduleIndependently(
  scenario: ScenarioInput,
  result: StrategyResult
): void {
  const vMap = new Map(scenario.vehicles.map((v) => [v.id, v]));
  const energyByVehicle = new Map<string, number>();
  const chargersBySlot = new Map<number, Set<number>>();
  const powerBySlot = new Map<number, number>();

  for (const a of result.allocations) {
    const v = vMap.get(a.vehicleId);
    expect(v).toBeDefined();
    if (!v) continue;

    const arr = parseTimeToSlot(v.arrivalTime)!;
    const dep = parseTimeToSlot(v.departureTime)!;

    // 1. Availability window
    expect(a.slot).toBeGreaterThanOrEqual(arr);
    expect(a.slot).toBeLessThan(dep);

    // 2. Non-negative energy & power
    expect(a.energyKwh).toBeGreaterThanOrEqual(0);
    expect(a.powerKw).toBeGreaterThanOrEqual(0);

    // 3. Dimensional correctness: E = P * 0.25h
    expect(a.energyKwh).toBeCloseTo(a.powerKw * 0.25, 6);

    // 4. Power limit
    const maxP = Math.min(v.maxChargePowerKw, scenario.site.chargerMaxPowerKw);
    expect(a.powerKw).toBeLessThanOrEqual(maxP + 1e-6);

    // 5. No double-booked chargers
    const cSet = chargersBySlot.get(a.slot) ?? new Set<number>();
    expect(cSet.has(a.chargerIndex)).toBe(false);
    expect(a.chargerIndex).toBeGreaterThanOrEqual(0);
    expect(a.chargerIndex).toBeLessThan(scenario.site.chargerCount);
    cSet.add(a.chargerIndex);
    chargersBySlot.set(a.slot, cSet);

    powerBySlot.set(a.slot, (powerBySlot.get(a.slot) ?? 0) + a.powerKw);
    energyByVehicle.set(a.vehicleId, (energyByVehicle.get(a.vehicleId) ?? 0) + a.energyKwh);
  }

  // 6. Grid limit including base load
  for (let s = 0; s < 96; s++) {
    const base = scenario.site.baseLoadKw[s] ?? 0;
    const chg = powerBySlot.get(s) ?? 0;
    expect(base + chg).toBeLessThanOrEqual(scenario.site.gridLimitKw + 1e-6);
  }

  // 7. No vehicle exceeds its required energy
  for (const v of scenario.vehicles) {
    const req = Math.max(0, (v.batteryCapacityKwh * (v.targetSocPct - v.initialSocPct)) / 100);
    const deliv = energyByVehicle.get(v.id) ?? 0;
    expect(deliv).toBeLessThanOrEqual(req + 1e-4);
  }
}

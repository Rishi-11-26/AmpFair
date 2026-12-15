import { describe, expect, it } from 'vitest';
import {
  EPSILON,
  PRESET_SCENARIOS,
  SLOT_HOURS,
  expandHourlyToSlots,
  runComparison,
  type ScenarioInput,
  type StrategyResult,
} from '../engine';

function assertAllInvariants(scenario: ScenarioInput, result: StrategyResult) {
  const vehicleMap = new Map(scenario.vehicles.map((v) => [v.id, v]));
  const summaryMap = new Map(result.vehicleSummaries.map((s) => [s.vehicleId, s]));

  // Group allocations by slot and by vehicle
  const bySlot = new Map<number, typeof result.allocations>();
  const byVehicle = new Map<string, typeof result.allocations>();

  for (const a of result.allocations) {
    // 2. No negative energy or power
    expect(a.energyKwh).toBeGreaterThanOrEqual(0);
    expect(a.powerKw).toBeGreaterThanOrEqual(0);
    expect(a.cost).toBeGreaterThanOrEqual(0);

    const v = vehicleMap.get(a.vehicleId);
    const sum = summaryMap.get(a.vehicleId);
    expect(v).toBeDefined();
    expect(sum).toBeDefined();

    // 1. No charging outside availability windows
    expect(a.slot).toBeGreaterThanOrEqual(sum!.arrivalSlot);
    expect(a.slot).toBeLessThan(sum!.departureSlot);

    // 6. No vehicle exceeds its maximum charging power or charger max power
    const maxAllowed = Math.min(v!.maxChargePowerKw, scenario.site.chargerMaxPowerKw);
    expect(a.powerKw).toBeLessThanOrEqual(maxAllowed + EPSILON);
    expect(a.energyKwh).toBeCloseTo(a.powerKw * SLOT_HOURS, 6);

    const sList = bySlot.get(a.slot) ?? [];
    sList.push(a);
    bySlot.set(a.slot, sList);

    const vList = byVehicle.get(a.vehicleId) ?? [];
    vList.push(a);
    byVehicle.set(a.vehicleId, vList);
  }

  for (const [slot, allocs] of bySlot.entries()) {
    // 4. No charger double-booked & chargerCount respected
    const chargers = new Set(allocs.map((a) => a.chargerIndex));
    expect(chargers.size).toBe(allocs.length);
    expect(allocs.length).toBeLessThanOrEqual(scenario.site.chargerCount);

    // 5. Grid capacity respected
    const chargingKw = allocs.reduce((s, a) => s + a.powerKw, 0);
    const baseKw = scenario.site.baseLoadKw[slot] ?? 0;
    expect(baseKw + chargingKw).toBeLessThanOrEqual(scenario.site.gridLimitKw + EPSILON);
  }

  // 3. No vehicle exceeds its demand & 7. Energy reconciles with sessions
  let totalDeliveredFromVehicles = 0;
  for (const sum of result.vehicleSummaries) {
    expect(sum.energyDeliveredKwh).toBeLessThanOrEqual(sum.energyRequiredKwh + 1e-4);
    const sessionEnergy = sum.sessions.reduce((s, sess) => s + sess.energyKwh, 0);
    expect(sessionEnergy).toBeCloseTo(sum.energyDeliveredKwh, 4);
    totalDeliveredFromVehicles += sum.energyDeliveredKwh;
  }

  // 8. Metrics match underlying schedule
  expect(result.metrics.totalEnergyDeliveredKwh).toBeCloseTo(totalDeliveredFromVehicles, 4);
  const allocEnergy = result.allocations.reduce((s, a) => s + a.energyKwh, 0);
  expect(result.metrics.totalEnergyDeliveredKwh).toBeCloseTo(allocEnergy, 4);
  expect(result.metrics.jainsFairnessIndex).toBeGreaterThan(0);
  expect(result.metrics.jainsFairnessIndex).toBeLessThanOrEqual(1 + EPSILON);
}

describe('Property & Invariant Tests', () => {
  it('enforces all 8 invariants across all preset scenarios', () => {
    for (const preset of PRESET_SCENARIOS) {
      const comp = runComparison(preset);
      assertAllInvariants(preset, comp.fifo);
      assertAllInvariants(preset, comp.ampfair);
    }
  });

  it('handles 60-vehicle stress scenario under tight grid & charger constraints', () => {
    const vehicles = Array.from({ length: 60 }, (_, i) => {
      const arrHour = 6 + (i % 10);
      const durHours = 2 + (i % 6);
      const depHour = Math.min(24, arrHour + durHours);
      const priorities = ['high', 'normal', 'low'] as const;
      return {
        id: `stress-${i}`,
        name: `Stress EV ${i}`,
        arrivalTime: `${String(arrHour).padStart(2, '0')}:00`,
        departureTime: `${String(depHour).padStart(2, '0')}:00`,
        batteryCapacityKwh: 50 + (i % 4) * 15,
        initialSocPct: 15 + (i % 5) * 10,
        targetSocPct: 80,
        maxChargePowerKw: i % 3 === 0 ? 7.4 : 11,
        priority: priorities[i % 3]!,
      };
    });

    const stressScenario: ScenarioInput = {
      id: 'stress-60',
      name: '60-Vehicle Stress Test',
      description: 'Stress test with 60 vehicles, 12 chargers, 180 kW grid limit',
      site: {
        chargerCount: 12,
        chargerMaxPowerKw: 11,
        gridLimitKw: 180,
        baseLoadKw: expandHourlyToSlots(
          Array.from({ length: 24 }, (_, h) => 40 + (h >= 9 && h <= 17 ? 45 : 10))
        ),
        tariffPerKwh: expandHourlyToSlots(
          Array.from({ length: 24 }, (_, h) => (h >= 16 && h <= 20 ? 0.42 : 0.16))
        ),
      },
      vehicles,
    };

    const t0 = performance.now();
    const comp = runComparison(stressScenario);
    const elapsedMs = performance.now() - t0;

    assertAllInvariants(stressScenario, comp.fifo);
    assertAllInvariants(stressScenario, comp.ampfair);
    expect(elapsedMs).toBeLessThan(1000);
  });
});

import { describe, expect, it } from 'vitest';
import {
  EPSILON,
  PRESET_SCENARIOS,
  expandHourlyToSlots,
  runComparison,
  runStrategy,
  validateScenario,
  type ScenarioInput,
} from '../engine';

function makeScenario(overrides: Partial<ScenarioInput> = {}): ScenarioInput {
  return {
    id: 'test-scenario',
    name: 'Test Scenario',
    description: 'Unit test scenario',
    site: {
      chargerCount: 2,
      chargerMaxPowerKw: 11,
      gridLimitKw: 50,
      baseLoadKw: expandHourlyToSlots(Array(24).fill(10)),
      tariffPerKwh: expandHourlyToSlots(Array(24).fill(0.2)),
      ...overrides.site,
    },
    vehicles: overrides.vehicles ?? [],
    ...overrides,
  };
}

describe('Validation', () => {
  it('rejects invalid arrival/departure, negative SoC, and duplicate IDs', () => {
    const scenario = makeScenario({
      vehicles: [
        {
          id: 'v1',
          name: 'Bad Time',
          arrivalTime: '12:00',
          departureTime: '10:00',
          batteryCapacityKwh: 60,
          initialSocPct: 50,
          targetSocPct: 40,
          maxChargePowerKw: 11,
          priority: 'normal',
        },
        {
          id: 'v1',
          name: 'Dup ID',
          arrivalTime: '08:00',
          departureTime: '12:00',
          batteryCapacityKwh: 60,
          initialSocPct: 20,
          targetSocPct: 80,
          maxChargePowerKw: 11,
          priority: 'normal',
        },
      ],
    });

    const res = validateScenario(scenario);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('warns when base load exceeds grid limit', () => {
    const scenario = makeScenario({
      site: {
        chargerCount: 2,
        chargerMaxPowerKw: 11,
        gridLimitKw: 30,
        baseLoadKw: expandHourlyToSlots(Array(24).fill(35)),
        tariffPerKwh: expandHourlyToSlots(Array(24).fill(0.2)),
      },
      vehicles: [
        {
          id: 'v1',
          name: 'EV 1',
          arrivalTime: '08:00',
          departureTime: '12:00',
          batteryCapacityKwh: 60,
          initialSocPct: 20,
          targetSocPct: 80,
          maxChargePowerKw: 11,
          priority: 'normal',
        },
      ],
    });

    const validation = validateScenario(scenario);
    expect(validation.valid).toBe(true);
    expect(validation.warnings.length).toBeGreaterThan(0);

    const res = runStrategy(scenario, 'ampfair');
    expect(res.metrics.totalEnergyDeliveredKwh).toBe(0);
    expect(res.metrics.totalUnmetEnergyKwh).toBeCloseTo(36, 3);
  });
});

describe('FIFO Baseline Scheduler', () => {
  it('strictly prioritizes earlier arrivals over urgent later arrivals', () => {
    const scenario = makeScenario({
      site: {
        chargerCount: 1,
        chargerMaxPowerKw: 11,
        gridLimitKw: 50,
        baseLoadKw: expandHourlyToSlots(Array(24).fill(10)),
        tariffPerKwh: expandHourlyToSlots(Array(24).fill(0.2)),
      },
      vehicles: [
        {
          id: 'early-lax',
          name: 'Early Lax',
          arrivalTime: '08:00',
          departureTime: '18:00',
          batteryCapacityKwh: 60,
          initialSocPct: 20,
          targetSocPct: 80, // 36 kWh -> ~3.27h
          maxChargePowerKw: 11,
          priority: 'low',
        },
        {
          id: 'late-urgent',
          name: 'Late Urgent',
          arrivalTime: '09:00',
          departureTime: '11:00', // 2h window -> 22 kWh max
          batteryCapacityKwh: 50,
          initialSocPct: 50,
          targetSocPct: 90, // 20 kWh
          maxChargePowerKw: 11,
          priority: 'high',
        },
      ],
    });

    const fifo = runStrategy(scenario, 'fifo');
    const early = fifo.vehicleSummaries.find((v) => v.vehicleId === 'early-lax')!;
    const late = fifo.vehicleSummaries.find((v) => v.vehicleId === 'late-urgent')!;

    expect(early.deadlineMet).toBe(true);
    expect(late.deadlineMet).toBe(false);
    expect(late.energyDeliveredKwh).toBe(0);

    // AmpFair should save the urgent vehicle AND still finish the lax vehicle later!
    const ampfair = runStrategy(scenario, 'ampfair');
    const afEarly = ampfair.vehicleSummaries.find((v) => v.vehicleId === 'early-lax')!;
    const afLate = ampfair.vehicleSummaries.find((v) => v.vehicleId === 'late-urgent')!;
    expect(afEarly.deadlineMet).toBe(true);
    expect(afLate.deadlineMet).toBe(true);
  });
});

describe('Edge Cases & Constraints', () => {
  it('handles zero demand and already-full vehicles cleanly', () => {
    const scenario = makeScenario({
      vehicles: [
        {
          id: 'full-1',
          name: 'Already Full',
          arrivalTime: '08:00',
          departureTime: '12:00',
          batteryCapacityKwh: 60,
          initialSocPct: 80,
          targetSocPct: 80,
          maxChargePowerKw: 11,
          priority: 'normal',
        },
      ],
    });

    const res = runComparison(scenario);
    expect(res.fifo.allocations).toHaveLength(0);
    expect(res.ampfair.allocations).toHaveLength(0);
    expect(res.ampfair.metrics.jainsFairnessIndex).toBe(1);
    expect(res.ampfair.vehicleSummaries[0]?.explanation.primaryBottleneck).toBe('zero-demand');
  });

  it('reports impossible deadlines explicitly without exceeding vehicle power', () => {
    const scenario = makeScenario({
      vehicles: [
        {
          id: 'impossible',
          name: 'Impossible EV',
          arrivalTime: '10:00',
          departureTime: '11:00', // 1 hour max = 11 kWh
          batteryCapacityKwh: 100,
          initialSocPct: 10,
          targetSocPct: 90, // 80 kWh needed
          maxChargePowerKw: 11,
          priority: 'high',
        },
      ],
    });

    const res = runStrategy(scenario, 'ampfair');
    const v = res.vehicleSummaries[0]!;
    expect(v.energyDeliveredKwh).toBeCloseTo(11, 3);
    expect(v.unmetEnergyKwh).toBeCloseTo(69, 3);
    expect(v.deadlineMet).toBe(false);
    expect(v.explanation.primaryBottleneck).toBe('window');
  });

  it('enforces shared grid capacity across simultaneous arrivals', () => {
    const scenario = makeScenario({
      site: {
        chargerCount: 4,
        chargerMaxPowerKw: 22,
        gridLimitKw: 30,
        baseLoadKw: expandHourlyToSlots(Array(24).fill(10)), // 20 kW available
        tariffPerKwh: expandHourlyToSlots(Array(24).fill(0.2)),
      },
      vehicles: Array.from({ length: 4 }, (_, i) => ({
        id: `sim-${i}`,
        name: `Sim EV ${i}`,
        arrivalTime: '09:00',
        departureTime: '11:00',
        batteryCapacityKwh: 60,
        initialSocPct: 20,
        targetSocPct: 80,
        maxChargePowerKw: 22,
        priority: 'normal' as const,
      })),
    });

    const res = runStrategy(scenario, 'ampfair');
    for (const st of res.slotStates) {
      expect(st.totalLoadKw).toBeLessThanOrEqual(30 + EPSILON);
    }
    expect(res.metrics.peakGridDemandKw).toBeLessThanOrEqual(30 + EPSILON);
  });

  it('is strictly deterministic for identical inputs', () => {
    for (const preset of PRESET_SCENARIOS) {
      const run1 = runComparison(preset);
      const run2 = runComparison(preset);
      expect(run1.fifo.allocations).toEqual(run2.fifo.allocations);
      expect(run1.ampfair.allocations).toEqual(run2.ampfair.allocations);
      expect(run1.ampfair.metrics).toEqual(run2.ampfair.metrics);
    }
  });
});

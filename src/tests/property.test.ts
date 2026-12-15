import { describe, expect, it } from 'vitest';
import {
  expandHourlyToSlots,
  formatSlotToTime,
  runComparison,
  validateScenario,
  type ScenarioInput,
  type VehiclePriority,
} from '../engine';
import { verifyScheduleIndependently } from './verifyHelper';

// Deterministic Mulberry32 PRNG
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSeededScenario(seed: number): ScenarioInput {
  const rng = createRng(seed);
  const chargerCount = 1 + Math.floor(rng() * 12);
  const chargerMaxPowerKw = [3.7, 7.4, 11, 22][Math.floor(rng() * 4)]!;
  const gridLimitKw = 15 + Math.floor(rng() * 200);
  const baseHourly = Array.from({ length: 24 }, () => Math.floor(rng() * Math.min(40, gridLimitKw * 0.7)));
  const tariffHourly = Array.from({ length: 24 }, () => Number((0.08 + rng() * 0.42).toFixed(2)));

  const vehicleCount = Math.floor(rng() * 35); // includes 0-vehicle edge case
  const priorities: VehiclePriority[] = ['high', 'normal', 'low'];

  const vehicles = Array.from({ length: vehicleCount }, (_, i) => {
    const arrSlot = Math.floor(rng() * 95); // [0..94]
    const depSlot = arrSlot + 1 + Math.floor(rng() * (96 - arrSlot));
    const initSoc = Math.floor(rng() * 90);
    const targetSoc = initSoc + Math.floor(rng() * (101 - initSoc));
    return {
      id: `s${seed}-v${i}`,
      name: `EV ${i}`,
      arrivalTime: formatSlotToTime(arrSlot),
      departureTime: formatSlotToTime(depSlot),
      batteryCapacityKwh: 20 + Math.floor(rng() * 100),
      initialSocPct: initSoc,
      targetSocPct: targetSoc,
      maxChargePowerKw: [3.7, 7.4, 11, 22][Math.floor(rng() * 4)]!,
      priority: priorities[Math.floor(rng() * 3)]!,
    };
  });

  return {
    id: `seed-${seed}`,
    name: `Seeded ${seed}`,
    description: 'Randomized seeded scenario',
    site: {
      chargerCount,
      chargerMaxPowerKw,
      gridLimitKw,
      baseLoadKw: expandHourlyToSlots(baseHourly),
      tariffPerKwh: expandHourlyToSlots(tariffHourly),
    },
    vehicles,
  };
}

describe('Phase 5: Seeded Property Tests, Edge Cases & Performance', () => {
  it('passes independent invariant verification across 120 seeded scenarios', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const scenario = generateSeededScenario(seed);
      const comp = runComparison(scenario);
      expect(comp.validation.valid).toBe(true);
      verifyScheduleIndependently(scenario, comp.fifo);
      verifyScheduleIndependently(scenario, comp.ampfair);
    }
  }, 30000);

  it('handles boundary slots (00:00-00:15, 23:45-24:00), tiny fractional energy, and empty fleets', () => {
    const scenario: ScenarioInput = {
      id: 'edge-boundaries',
      name: 'Boundary Edge Cases',
      description: 'First slot, last slot, fractional energy',
      site: {
        chargerCount: 2,
        chargerMaxPowerKw: 11,
        gridLimitKw: 40,
        baseLoadKw: expandHourlyToSlots(Array(24).fill(10)),
        tariffPerKwh: expandHourlyToSlots(Array(24).fill(0.2)),
      },
      vehicles: [
        {
          id: 'first-slot',
          name: 'First Slot',
          arrivalTime: '00:00',
          departureTime: '00:15',
          batteryCapacityKwh: 50,
          initialSocPct: 50,
          targetSocPct: 50.1, // 0.05 kWh tiny fractional
          maxChargePowerKw: 11,
          priority: 'normal',
        },
        {
          id: 'last-slot',
          name: 'Last Slot',
          arrivalTime: '23:45',
          departureTime: '24:00',
          batteryCapacityKwh: 50,
          initialSocPct: 80,
          targetSocPct: 85, // 2.5 kWh
          maxChargePowerKw: 11,
          priority: 'high',
        },
      ],
    };

    const comp = runComparison(scenario);
    verifyScheduleIndependently(scenario, comp.fifo);
    verifyScheduleIndependently(scenario, comp.ampfair);
    expect(comp.ampfair.metrics.totalEnergyDeliveredKwh).toBeCloseTo(2.55, 3);

    // Empty vehicle list
    const emptyScenario: ScenarioInput = { ...scenario, vehicles: [] };
    const emptyComp = runComparison(emptyScenario);
    expect(emptyComp.validation.valid).toBe(true);
    expect(emptyComp.ampfair.metrics.totalEnergyDeliveredKwh).toBe(0);
    expect(emptyComp.ampfair.metrics.jainsFairnessIndex).toBe(1);
  });

  it('rejects zero chargers and negative tariffs explicitly', () => {
    const base: ScenarioInput = generateSeededScenario(42);
    expect(
      validateScenario({ ...base, site: { ...base.site, chargerCount: 0 } }).valid
    ).toBe(false);
    expect(
      validateScenario({
        ...base,
        site: { ...base.site, tariffPerKwh: expandHourlyToSlots(Array(24).fill(-0.1)) },
      }).valid
    ).toBe(false);
  });

  it('benchmarks execution time for 10, 50, 100, and 250 EVs', () => {
    const sizes = [10, 50, 100, 250];
    const timings: string[] = [];

    for (const n of sizes) {
      const base = generateSeededScenario(1000 + n);
      const vehicles = Array.from({ length: n }, (_, i) => ({
        id: `perf-${n}-${i}`,
        name: `Perf EV ${i}`,
        arrivalTime: formatSlotToTime((i * 3) % 60),
        departureTime: formatSlotToTime(Math.min(96, ((i * 3) % 60) + 16 + (i % 20))),
        batteryCapacityKwh: 60,
        initialSocPct: 25,
        targetSocPct: 80,
        maxChargePowerKw: 11,
        priority: (['high', 'normal', 'low'] as const)[i % 3]!,
      }));

      const sc: ScenarioInput = {
        ...base,
        site: { ...base.site, chargerCount: Math.max(4, Math.ceil(n / 5)), gridLimitKw: n * 4 },
        vehicles,
      };

      const t0 = performance.now();
      const comp = runComparison(sc);
      const ms = performance.now() - t0;
      verifyScheduleIndependently(sc, comp.fifo);
      verifyScheduleIndependently(sc, comp.ampfair);
      timings.push(`${n} EVs: ${ms.toFixed(2)} ms`);
      expect(ms).toBeLessThan(2000);
    }

    console.info('\n--- PERFORMANCE BENCHMARKS (FIFO + AMPFAIR) ---\n' + timings.join(' | '));
  });
});

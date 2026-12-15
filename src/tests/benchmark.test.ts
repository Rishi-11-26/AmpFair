import { describe, expect, it } from 'vitest';
import {
  expandHourlyToSlots,
  parseTimeToSlot,
  runComparison,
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

const flatBase = (kw: number) => expandHourlyToSlots(Array(24).fill(kw));
const flatTariff = (p: number) => expandHourlyToSlots(Array(24).fill(p));

function build18Benchmarks(): ScenarioInput[] {
  return [
    // 1. 1 EV with abundant capacity
    {
      id: 'b01-single-abundant',
      name: '01: 1 EV Abundant Capacity',
      description: 'Single EV with ample chargers and grid',
      site: { chargerCount: 4, chargerMaxPowerKw: 22, gridLimitKw: 100, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [{ id: 'v1', name: 'EV 1', arrivalTime: '08:00', departureTime: '14:00', batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' }],
    },
    // 2. Many EVs with only one charger
    {
      id: 'b02-many-one-charger',
      name: '02: 10 EVs / 1 Charger',
      description: 'Severe charger bottleneck',
      site: { chargerCount: 1, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: Array.from({ length: 10 }, (_, i) => ({
        id: `v${i}`, name: `EV ${i}`, arrivalTime: '08:00', departureTime: `${12 + (i % 6)}:00`,
        batteryCapacityKwh: 50, initialSocPct: 40, targetSocPct: 80, maxChargePowerKw: 11,
        priority: i % 3 === 0 ? 'high' : 'normal',
      })),
    },
    // 3. 50 EVs competing for 4 chargers
    {
      id: 'b03-50-evs-4-chargers',
      name: '03: 50 EVs / 4 Chargers',
      description: 'Extreme contention',
      site: { chargerCount: 4, chargerMaxPowerKw: 11, gridLimitKw: 80, baseLoadKw: flatBase(15), tariffPerKwh: flatTariff(0.2) },
      vehicles: Array.from({ length: 50 }, (_, i) => {
        const arrH = 6 + (i % 8);
        const depH = Math.min(24, arrH + 3 + (i % 8));
        return {
          id: `v${i}`, name: `EV ${i}`, arrivalTime: `${String(arrH).padStart(2, '0')}:00`,
          departureTime: `${String(depH).padStart(2, '0')}:00`,
          batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11,
          priority: i % 4 === 0 ? 'high' : i % 4 === 1 ? 'low' : 'normal',
        };
      }),
    },
    // 4. Simultaneous arrivals
    {
      id: 'b04-simultaneous-arrivals',
      name: '04: Simultaneous Arrivals',
      description: '8 EVs arrive at 08:00 with different deadlines',
      site: { chargerCount: 3, chargerMaxPowerKw: 11, gridLimitKw: 60, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: Array.from({ length: 8 }, (_, i) => ({
        id: `v${i}`, name: `EV ${i}`, arrivalTime: '08:00',
        departureTime: `${10 + i}:00`,
        batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal',
      })),
    },
    // 5. Identical departure deadlines
    {
      id: 'b05-identical-deadlines',
      name: '05: Identical Deadlines',
      description: 'All EVs depart at 17:00',
      site: { chargerCount: 3, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: Array.from({ length: 8 }, (_, i) => ({
        id: `v${i}`, name: `EV ${i}`, arrivalTime: `${String(8 + i).padStart(2, '0')}:00`, departureTime: '17:00',
        batteryCapacityKwh: 60, initialSocPct: 25, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal',
      })),
    },
    // 6. Urgent vehicle arriving late
    {
      id: 'b06-late-urgent',
      name: '06: Late Urgent Arrival',
      description: 'Urgent EV arrives after lax EVs',
      site: { chargerCount: 1, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'lax1', name: 'Lax 1', arrivalTime: '08:00', departureTime: '18:00', batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'low' },
        { id: 'urg1', name: 'Urgent Late', arrivalTime: '09:00', departureTime: '11:30', batteryCapacityKwh: 50, initialSocPct: 40, targetSocPct: 85, maxChargePowerKw: 11, priority: 'high' },
      ],
    },
    // 7. Low-priority vehicle with very tight deadline
    {
      id: 'b07-low-prio-tight',
      name: '07: Low-Priority Tight Deadline',
      description: 'Low priority EV with 2h window vs normal EVs',
      site: { chargerCount: 1, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'norm1', name: 'Normal Lax', arrivalTime: '08:00', departureTime: '18:00', batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'low1', name: 'Low Tight', arrivalTime: '09:00', departureTime: '11:00', batteryCapacityKwh: 40, initialSocPct: 45, targetSocPct: 90, maxChargePowerKw: 11, priority: 'low' },
      ],
    },
    // 8. Large differences in battery capacity
    {
      id: 'b08-battery-disparity',
      name: '08: Battery Capacity Disparity',
      description: '24 kWh city EV vs 135 kWh truck',
      site: { chargerCount: 2, chargerMaxPowerKw: 22, gridLimitKw: 60, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'small', name: 'City 24kWh', arrivalTime: '08:00', departureTime: '12:00', batteryCapacityKwh: 24, initialSocPct: 20, targetSocPct: 90, maxChargePowerKw: 7.4, priority: 'normal' },
        { id: 'truck', name: 'Truck 135kWh', arrivalTime: '08:00', departureTime: '16:00', batteryCapacityKwh: 135, initialSocPct: 10, targetSocPct: 85, maxChargePowerKw: 22, priority: 'normal' },
        { id: 'mid', name: 'Sedan 60kWh', arrivalTime: '08:30', departureTime: '13:30', batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      ],
    },
    // 9. Very limited grid capacity
    {
      id: 'b09-very-limited-grid',
      name: '09: Very Limited Grid',
      description: '4 chargers but only 15 kW grid headroom',
      site: { chargerCount: 4, chargerMaxPowerKw: 11, gridLimitKw: 25, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: Array.from({ length: 5 }, (_, i) => ({
        id: `v${i}`, name: `EV ${i}`, arrivalTime: '08:00', departureTime: '14:00',
        batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal',
      })),
    },
    // 10. High base load (with midday blackout)
    {
      id: 'b10-high-base-load',
      name: '10: High Base Load Blackout',
      description: 'Base load hits grid limit 11:00-14:00',
      site: {
        chargerCount: 3, chargerMaxPowerKw: 11, gridLimitKw: 60,
        baseLoadKw: expandHourlyToSlots(Array.from({ length: 24 }, (_, h) => (h >= 11 && h < 14 ? 60 : 20))),
        tariffPerKwh: flatTariff(0.2),
      },
      vehicles: Array.from({ length: 4 }, (_, i) => ({
        id: `v${i}`, name: `EV ${i}`, arrivalTime: '08:00', departureTime: '16:00',
        batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal',
      })),
    },
    // 11. Large differences in electricity tariffs
    {
      id: 'b11-tariff-spread',
      name: '11: Large Tariff Spread',
      description: '$0.50/kWh peak vs $0.08/kWh off-peak',
      site: {
        chargerCount: 2, chargerMaxPowerKw: 11, gridLimitKw: 60, baseLoadKw: flatBase(10),
        tariffPerKwh: expandHourlyToSlots(Array.from({ length: 24 }, (_, h) => (h >= 8 && h < 12 ? 0.5 : 0.08))),
      },
      vehicles: [
        { id: 'v1', name: 'EV 1', arrivalTime: '08:00', departureTime: '18:00', batteryCapacityKwh: 60, initialSocPct: 25, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'v2', name: 'EV 2', arrivalTime: '08:00', departureTime: '18:00', batteryCapacityKwh: 60, initialSocPct: 25, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      ],
    },
    // 12. Several vehicles with impossible energy requirements
    {
      id: 'b12-impossible-reqs',
      name: '12: Impossible Requirements',
      description: 'Vehicles requesting more kWh than physically possible in window',
      site: { chargerCount: 2, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'imp1', name: 'Imp 1', arrivalTime: '09:00', departureTime: '11:00', batteryCapacityKwh: 100, initialSocPct: 10, targetSocPct: 90, maxChargePowerKw: 11, priority: 'high' },
        { id: 'imp2', name: 'Imp 2', arrivalTime: '09:00', departureTime: '10:30', batteryCapacityKwh: 80, initialSocPct: 20, targetSocPct: 95, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'feas', name: 'Feasible', arrivalTime: '09:30', departureTime: '13:00', batteryCapacityKwh: 40, initialSocPct: 40, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      ],
    },
    // 13. Zero-demand vehicles
    {
      id: 'b13-zero-demand',
      name: '13: Zero-Demand Mix',
      description: 'Mix of 0 kWh and positive-demand EVs',
      site: { chargerCount: 2, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'z1', name: 'Zero 1', arrivalTime: '08:00', departureTime: '12:00', batteryCapacityKwh: 60, initialSocPct: 80, targetSocPct: 80, maxChargePowerKw: 11, priority: 'high' },
        { id: 'p1', name: 'Pos 1', arrivalTime: '08:00', departureTime: '12:00', batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      ],
    },
    // 14. All fully charged vehicles
    {
      id: 'b14-all-full',
      name: '14: All Fully Charged',
      description: 'All vehicles at 100% SoC',
      site: { chargerCount: 2, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'f1', name: 'Full 1', arrivalTime: '08:00', departureTime: '12:00', batteryCapacityKwh: 60, initialSocPct: 100, targetSocPct: 100, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'f2', name: 'Full 2', arrivalTime: '09:00', departureTime: '13:00', batteryCapacityKwh: 75, initialSocPct: 100, targetSocPct: 100, maxChargePowerKw: 11, priority: 'high' },
      ],
    },
    // 15. Scenario where FIFO is already optimal
    {
      id: 'b15-fifo-optimal',
      name: '15: FIFO Already Optimal',
      description: 'Non-overlapping sequential arrivals on flat tariff',
      site: { chargerCount: 2, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 's1', name: 'Seq 1', arrivalTime: '06:00', departureTime: '10:00', batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
        { id: 's2', name: 'Seq 2', arrivalTime: '11:00', departureTime: '15:00', batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
        { id: 's3', name: 'Seq 3', arrivalTime: '16:00', departureTime: '20:00', batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      ],
    },
    // 16. Scenario where AmpFair has a meaningful advantage
    {
      id: 'b16-ampfair-advantage',
      name: '16: AmpFair Advantage',
      description: '3 lax early EVs block 3 urgent short-stay EVs under FIFO',
      site: { chargerCount: 2, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'e1', name: 'Early Lax 1', arrivalTime: '08:00', departureTime: '19:00', batteryCapacityKwh: 75, initialSocPct: 20, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'e2', name: 'Early Lax 2', arrivalTime: '08:00', departureTime: '19:00', batteryCapacityKwh: 75, initialSocPct: 20, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'u1', name: 'Urgent 1', arrivalTime: '08:30', departureTime: '11:00', batteryCapacityKwh: 50, initialSocPct: 40, targetSocPct: 85, maxChargePowerKw: 11, priority: 'high' },
        { id: 'u2', name: 'Urgent 2', arrivalTime: '09:00', departureTime: '11:30', batteryCapacityKwh: 50, initialSocPct: 40, targetSocPct: 85, maxChargePowerKw: 11, priority: 'high' },
      ],
    },
    // 17. Cost minimization conflicts with deadline satisfaction
    {
      id: 'b17-cost-vs-deadline',
      name: '17: Cost vs Deadline Conflict',
      description: 'High morning tariff, cheap evening tariff, tight afternoon deadline',
      site: {
        chargerCount: 1, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10),
        tariffPerKwh: expandHourlyToSlots(Array.from({ length: 24 }, (_, h) => (h < 13 ? 0.45 : 0.1))),
      },
      vehicles: [
        { id: 'c1', name: 'Tight Cost EV', arrivalTime: '09:00', departureTime: '13:30', batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      ],
    },
    // 18. Fairness conflicts with urgency
    {
      id: 'b18-fairness-vs-urgency',
      name: '18: Fairness vs Urgency Conflict',
      description: '4 EVs on 1 charger where 1 is urgent and 3 have equal long windows',
      site: { chargerCount: 1, chargerMaxPowerKw: 11, gridLimitKw: 50, baseLoadKw: flatBase(10), tariffPerKwh: flatTariff(0.2) },
      vehicles: [
        { id: 'u', name: 'Urgent Short', arrivalTime: '08:00', departureTime: '10:30', batteryCapacityKwh: 50, initialSocPct: 40, targetSocPct: 85, maxChargePowerKw: 11, priority: 'high' },
        { id: 'l1', name: 'Long 1', arrivalTime: '08:00', departureTime: '14:00', batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'l2', name: 'Long 2', arrivalTime: '08:00', departureTime: '14:00', batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
        { id: 'l3', name: 'Long 3', arrivalTime: '08:00', departureTime: '14:00', batteryCapacityKwh: 60, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      ],
    },
  ];
}

describe('Phase 2: 18-Scenario Benchmark Suite', () => {
  const benchmarks = build18Benchmarks();

  it('executes all 18 scenarios with zero hard-constraint violations', () => {
    const summaryRows: string[] = [];
    for (const sc of benchmarks) {
      const comp = runComparison(sc);
      expect(comp.validation.valid).toBe(true);
      verifyScheduleIndependently(sc, comp.fifo);
      verifyScheduleIndependently(sc, comp.ampfair);

      const f = comp.fifo.metrics;
      const a = comp.ampfair.metrics;
      summaryRows.push(
        `${sc.name} | Feas:${a.individuallyFeasibleCount}/${a.vehiclesWithDemandCount} (UB:${a.achievableDeadlinesUpperBound}) | FIFO: ${f.totalEnergyDeliveredKwh.toFixed(1)}kWh, unmet ${f.totalUnmetEnergyKwh.toFixed(1)}, DL ${f.deadlineSatisfactionPct.toFixed(0)}% (Feas ${f.feasibleDeadlineSatisfactionPct.toFixed(0)}%), J=${f.jainsFairnessIndex.toFixed(3)}, $${f.estimatedCost.toFixed(2)} | AmpFair: ${a.totalEnergyDeliveredKwh.toFixed(1)}kWh, unmet ${a.totalUnmetEnergyKwh.toFixed(1)}, DL ${a.deadlineSatisfactionPct.toFixed(0)}% (Feas ${a.feasibleDeadlineSatisfactionPct.toFixed(0)}%), J=${a.jainsFairnessIndex.toFixed(3)}, $${a.estimatedCost.toFixed(2)}`
      );
    }

    // Verify key expected behaviors:
    const b11 = runComparison(benchmarks[10]!); // Tariff spread
    expect(b11.ampfair.metrics.estimatedCost).toBeLessThan(b11.fifo.metrics.estimatedCost);

    const b16 = runComparison(benchmarks[15]!); // AmpFair advantage
    expect(b16.ampfair.metrics.deadlineSatisfactionPct).toBeGreaterThan(
      b16.fifo.metrics.deadlineSatisfactionPct
    );

    const b17 = runComparison(benchmarks[16]!); // Cost vs deadline: must NOT miss deadline for tariff!
    expect(b17.ampfair.metrics.deadlineSatisfactionPct).toBe(100);

    console.info('\n--- 18-SCENARIO BENCHMARK RESULTS ---\n' + summaryRows.join('\n'));
  });
});

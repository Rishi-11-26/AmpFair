import { runComparison } from './index';
import type { ScenarioInput, SensitivityPoint } from './types';

export function runGridSensitivity(
  scenario: ScenarioInput,
  steps = 6
): SensitivityPoint[] {
  const baseLimit = scenario.site.gridLimitKw;
  const minLimit = Math.max(20, Math.round(baseLimit * 0.5));
  const maxLimit = Math.round(baseLimit * 1.5);
  const stepSize = Math.max(5, Math.round((maxLimit - minLimit) / Math.max(1, steps - 1)));

  const points: SensitivityPoint[] = [];
  for (let i = 0; i < steps; i++) {
    const val = i === steps - 1 ? maxLimit : minLimit + i * stepSize;
    const modified: ScenarioInput = {
      ...scenario,
      site: { ...scenario.site, gridLimitKw: val },
    };
    const res = runComparison(modified);
    points.push({
      parameterValue: val,
      label: `${val} kW`,
      fifoDeliveredKwh: res.fifo.metrics.totalEnergyDeliveredKwh,
      ampfairDeliveredKwh: res.ampfair.metrics.totalEnergyDeliveredKwh,
      fifoDeadlinePct: res.fifo.metrics.deadlineSatisfactionPct,
      ampfairDeadlinePct: res.ampfair.metrics.deadlineSatisfactionPct,
      fifoFairness: res.fifo.metrics.jainsFairnessIndex,
      ampfairFairness: res.ampfair.metrics.jainsFairnessIndex,
      fifoCost: res.fifo.metrics.estimatedCost,
      ampfairCost: res.ampfair.metrics.estimatedCost,
    });
  }
  return points;
}

export function runChargerSensitivity(
  scenario: ScenarioInput,
  maxChargers?: number
): SensitivityPoint[] {
  const base = scenario.site.chargerCount;
  const upper = maxChargers ?? Math.min(24, Math.max(base + 4, Math.ceil(base * 1.75)));
  const lower = Math.max(1, Math.floor(base * 0.5));
  const counts = new Set<number>();
  for (let c = lower; c <= upper; c += Math.max(1, Math.floor((upper - lower) / 5))) {
    counts.add(c);
  }
  counts.add(base);
  counts.add(upper);

  return [...counts]
    .sort((a, b) => a - b)
    .map((count) => {
      const modified: ScenarioInput = {
        ...scenario,
        site: { ...scenario.site, chargerCount: count },
      };
      const res = runComparison(modified);
      return {
        parameterValue: count,
        label: `${count} chargers`,
        fifoDeliveredKwh: res.fifo.metrics.totalEnergyDeliveredKwh,
        ampfairDeliveredKwh: res.ampfair.metrics.totalEnergyDeliveredKwh,
        fifoDeadlinePct: res.fifo.metrics.deadlineSatisfactionPct,
        ampfairDeadlinePct: res.ampfair.metrics.deadlineSatisfactionPct,
        fifoFairness: res.fifo.metrics.jainsFairnessIndex,
        ampfairFairness: res.ampfair.metrics.jainsFairnessIndex,
        fifoCost: res.fifo.metrics.estimatedCost,
        ampfairCost: res.ampfair.metrics.estimatedCost,
      };
    });
}

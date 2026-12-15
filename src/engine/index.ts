import { EPSILON } from './constants';
import { runAmpFairScheduler } from './ampfair';
import { runFifoScheduler } from './fifo';
import { computeVehicleSummariesAndMetrics } from './metrics';
import { createEmptySlotStates } from './allocation';
import { normalizeVehicle, validateScenario } from './validation';
import type {
  ComparisonResult,
  ScenarioInput,
  StrategyId,
  StrategyResult,
} from './types';

function buildEmptyStrategyResult(
  strategy: StrategyId,
  scenario: ScenarioInput,
  warnings: string[]
): StrategyResult {
  return {
    strategy,
    allocations: [],
    slotStates: createEmptySlotStates(scenario.site),
    vehicleSummaries: [],
    metrics: {
      totalEnergyRequiredKwh: 0,
      totalEnergyDeliveredKwh: 0,
      totalUnmetEnergyKwh: 0,
      vehiclesCount: scenario.vehicles.length,
      vehiclesWithDemandCount: 0,
      individuallyFeasibleCount: 0,
      infeasibleVehiclesCount: 0,
      achievableDeadlinesUpperBound: 0,
      vehiclesFullyCharged: 0,
      deadlineSatisfactionPct: 0,
      feasibleDeadlineSatisfactionPct: 0,
      averageWaitingMinutes: 0,
      peakGridDemandKw: scenario.site.baseLoadKw.reduce((m, v) => Math.max(m, v), 0),
      peakChargingDemandKw: 0,
      gridUtilizationPct: 0,
      estimatedCost: 0,
      chargerUtilizationPct: 0,
      jainsFairnessIndex: 1,
    },
    warnings,
  };
}

export function runStrategy(
  scenario: ScenarioInput,
  strategy: StrategyId
): StrategyResult {
  const validation = validateScenario(scenario);
  if (!validation.valid) {
    return buildEmptyStrategyResult(
      strategy,
      scenario,
      validation.errors.map((e) => e.message)
    );
  }

  const normalized = scenario.vehicles.map(normalizeVehicle);
  const raw =
    strategy === 'fifo'
      ? runFifoScheduler(normalized, scenario.site)
      : runAmpFairScheduler(normalized, scenario.site);

  const { vehicleSummaries, metrics } = computeVehicleSummariesAndMetrics(
    normalized,
    scenario.site,
    raw,
    strategy
  );

  const warnings = validation.warnings.map((w) => w.message);
  if (metrics.totalUnmetEnergyKwh > 0.1) {
    warnings.push(
      `${metrics.totalUnmetEnergyKwh.toFixed(1)} kWh of requested energy could not be delivered within vehicle windows and site constraints.`
    );
  }

  return {
    strategy,
    allocations: raw.allocations,
    slotStates: raw.slotStates,
    vehicleSummaries,
    metrics,
    warnings,
  };
}

export function runComparison(scenario: ScenarioInput): ComparisonResult {
  const validation = validateScenario(scenario);
  const fifo = runStrategy(scenario, 'fifo');
  const ampfair = runStrategy(scenario, 'ampfair');

  const tradeOffs: string[] = [];
  if (validation.valid) {
    const f = fifo.metrics;
    const a = ampfair.metrics;

    const deadlineDiff = a.deadlineSatisfactionPct - f.deadlineSatisfactionPct;
    if (Math.abs(deadlineDiff) > 0.5) {
      tradeOffs.push(
        deadlineDiff > 0
          ? `AmpFair satisfied ${deadlineDiff.toFixed(1)}% more vehicle deadlines (${a.vehiclesFullyCharged} vs ${f.vehiclesFullyCharged} fully charged).`
          : `FIFO satisfied ${Math.abs(deadlineDiff).toFixed(1)}% more deadlines in this configuration.`
      );
    }

    const fairnessDiff = a.jainsFairnessIndex - f.jainsFairnessIndex;
    if (Math.abs(fairnessDiff) > 0.005) {
      tradeOffs.push(
        fairnessDiff > 0
          ? `AmpFair improved Jain's fairness index by +${fairnessDiff.toFixed(3)} (${a.jainsFairnessIndex.toFixed(3)} vs ${f.jainsFairnessIndex.toFixed(3)}).`
          : `FIFO achieved higher Jain's fairness index by ${Math.abs(fairnessDiff).toFixed(3)} (${f.jainsFairnessIndex.toFixed(3)} vs ${a.jainsFairnessIndex.toFixed(3)}).`
      );
    }

    const costDiff = a.estimatedCost - f.estimatedCost;
    if (Math.abs(costDiff) > 0.05) {
      tradeOffs.push(
        costDiff < 0
          ? `AmpFair reduced estimated charging cost by $${Math.abs(costDiff).toFixed(2)} via tariff-aware deferral.`
          : `AmpFair cost $${costDiff.toFixed(2)} more than FIFO because urgent/fairness-critical slots fell during higher-tariff periods.`
      );
    }

    const energyDiff = a.totalEnergyDeliveredKwh - f.totalEnergyDeliveredKwh;
    if (Math.abs(energyDiff) > EPSILON) {
      tradeOffs.push(
        energyDiff > 0
          ? `AmpFair delivered ${energyDiff.toFixed(1)} kWh more total energy.`
          : `FIFO delivered ${Math.abs(energyDiff).toFixed(1)} kWh more total energy (AmpFair deferred some slack-heavy demand).`
      );
    }

    if (tradeOffs.length === 0) {
      tradeOffs.push('Both schedulers achieved virtually identical outcomes under these unconstrained parameters.');
    }
  }

  return {
    scenario,
    validation,
    fifo,
    ampfair,
    tradeOffs,
  };
}

export * from './types';
export * from './constants';
export * from './time';
export * from './validation';
export * from './presets';
export * from './sensitivity';

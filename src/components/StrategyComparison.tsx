import type { ComparisonResult } from '../engine';

interface StrategyComparisonProps {
  comparison: ComparisonResult;
}

export function StrategyComparison({ comparison }: StrategyComparisonProps) {
  const f = comparison.fifo.metrics;
  const a = comparison.ampfair.metrics;

  const rows: Array<{
    label: string;
    fifo: string;
    ampfair: string;
    delta: string;
    deltaTone: 'positive' | 'negative' | 'neutral';
  }> = [
    {
      label: 'Total Energy Delivered',
      fifo: `${f.totalEnergyDeliveredKwh.toFixed(1)} kWh`,
      ampfair: `${a.totalEnergyDeliveredKwh.toFixed(1)} kWh`,
      delta: formatDelta(a.totalEnergyDeliveredKwh - f.totalEnergyDeliveredKwh, ' kWh', 1),
      deltaTone: tone(a.totalEnergyDeliveredKwh - f.totalEnergyDeliveredKwh, true),
    },
    {
      label: 'Total Unmet Demand',
      fifo: `${f.totalUnmetEnergyKwh.toFixed(1)} kWh`,
      ampfair: `${a.totalUnmetEnergyKwh.toFixed(1)} kWh`,
      delta: formatDelta(a.totalUnmetEnergyKwh - f.totalUnmetEnergyKwh, ' kWh', 1),
      deltaTone: tone(a.totalUnmetEnergyKwh - f.totalUnmetEnergyKwh, false),
    },
    {
      label: 'Fully Charged Vehicles',
      fifo: `${f.vehiclesFullyCharged} / ${f.vehiclesWithDemandCount}`,
      ampfair: `${a.vehiclesFullyCharged} / ${a.vehiclesWithDemandCount}`,
      delta: formatDelta(a.vehiclesFullyCharged - f.vehiclesFullyCharged, '', 0),
      deltaTone: tone(a.vehiclesFullyCharged - f.vehiclesFullyCharged, true),
    },
    {
      label: 'Deadline Satisfaction (All)',
      fifo: `${f.deadlineSatisfactionPct.toFixed(1)}%`,
      ampfair: `${a.deadlineSatisfactionPct.toFixed(1)}%`,
      delta: formatDelta(a.deadlineSatisfactionPct - f.deadlineSatisfactionPct, '%', 1),
      deltaTone: tone(a.deadlineSatisfactionPct - f.deadlineSatisfactionPct, true),
    },
    {
      label: `Feasible Deadlines (${a.individuallyFeasibleCount} feas., ${a.infeasibleVehiclesCount} infeas.)`,
      fifo: `${f.feasibleDeadlineSatisfactionPct.toFixed(1)}%`,
      ampfair: `${a.feasibleDeadlineSatisfactionPct.toFixed(1)}%`,
      delta: formatDelta(
        a.feasibleDeadlineSatisfactionPct - f.feasibleDeadlineSatisfactionPct,
        '%',
        1
      ),
      deltaTone: tone(
        a.feasibleDeadlineSatisfactionPct - f.feasibleDeadlineSatisfactionPct,
        true
      ),
    },
    {
      label: 'Average Waiting Time',
      fifo: `${f.averageWaitingMinutes.toFixed(1)} min`,
      ampfair: `${a.averageWaitingMinutes.toFixed(1)} min`,
      delta: formatDelta(a.averageWaitingMinutes - f.averageWaitingMinutes, ' min', 1),
      deltaTone: tone(a.averageWaitingMinutes - f.averageWaitingMinutes, false),
    },
    {
      label: 'Peak Grid Demand',
      fifo: `${f.peakGridDemandKw.toFixed(1)} kW`,
      ampfair: `${a.peakGridDemandKw.toFixed(1)} kW`,
      delta: formatDelta(a.peakGridDemandKw - f.peakGridDemandKw, ' kW', 1),
      deltaTone: tone(a.peakGridDemandKw - f.peakGridDemandKw, false),
    },
    {
      label: 'Estimated Charging Cost',
      fifo: `$${f.estimatedCost.toFixed(2)}`,
      ampfair: `$${a.estimatedCost.toFixed(2)}`,
      delta: formatDelta(a.estimatedCost - f.estimatedCost, '', 2, '$'),
      deltaTone: tone(a.estimatedCost - f.estimatedCost, false),
    },
    {
      label: 'Charger Utilization',
      fifo: `${f.chargerUtilizationPct.toFixed(1)}%`,
      ampfair: `${a.chargerUtilizationPct.toFixed(1)}%`,
      delta: formatDelta(a.chargerUtilizationPct - f.chargerUtilizationPct, '%', 1),
      deltaTone: 'neutral',
    },
    {
      label: "Jain's Fairness Index",
      fifo: f.jainsFairnessIndex.toFixed(3),
      ampfair: a.jainsFairnessIndex.toFixed(3),
      delta: formatDelta(a.jainsFairnessIndex - f.jainsFairnessIndex, '', 3),
      deltaTone: tone(a.jainsFairnessIndex - f.jainsFairnessIndex, true, 0.002),
    },
  ];

  return (
    <section
      aria-label="Strategy Comparison"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="pb-3 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900">
          Strategy Comparison: FIFO Baseline vs. AmpFair
        </h3>
        <p className="text-xs text-slate-500">
          Both schedulers executed independently on the exact same scenario inputs.
        </p>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3 font-medium">Metric</th>
              <th className="py-2 px-3 font-medium text-right">FIFO Baseline</th>
              <th className="py-2 px-3 font-medium text-right text-emerald-700">
                AmpFair
              </th>
              <th className="py-2 pl-3 font-medium text-right">Delta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="py-2 pr-3 font-medium text-slate-800">{r.label}</td>
                <td className="py-2 px-3 text-right font-mono text-slate-700">
                  {r.fifo}
                </td>
                <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                  {r.ampfair}
                </td>
                <td
                  className={`py-2 pl-3 text-right font-mono font-medium ${
                    r.deltaTone === 'positive'
                      ? 'text-emerald-700'
                      : r.deltaTone === 'negative'
                        ? 'text-rose-600'
                        : 'text-slate-500'
                  }`}
                >
                  {r.delta}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3">
        <div className="text-xs font-semibold text-slate-800">
          Measured Outcomes & Trade-Offs
        </div>
        <ul className="mt-1.5 list-disc pl-4 text-xs text-slate-600 space-y-1">
          {comparison.tradeOffs.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function formatDelta(
  diff: number,
  suffix: string,
  decimals: number,
  prefix = ''
): string {
  if (Math.abs(diff) < Math.pow(10, -decimals) / 2) return '0';
  const sign = diff > 0 ? '+' : '-';
  return `${sign}${prefix}${Math.abs(diff).toFixed(decimals)}${suffix}`;
}

function tone(
  diff: number,
  higherIsBetter: boolean,
  threshold = 0.05
): 'positive' | 'negative' | 'neutral' {
  if (Math.abs(diff) < threshold) return 'neutral';
  const improved = higherIsBetter ? diff > 0 : diff < 0;
  return improved ? 'positive' : 'negative';
}

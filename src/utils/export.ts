import { formatSlotToTime, type ComparisonResult, type StrategyResult } from '../engine';

function escapeCsv(val: string | number | boolean): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateScheduleCsv(result: StrategyResult): string {
  const headers = [
    'Strategy',
    'Vehicle ID',
    'Vehicle Name',
    'Priority',
    'Arrival',
    'Departure',
    'Required kWh',
    'Delivered kWh',
    'Unmet kWh',
    'Satisfaction %',
    'Deadline Met',
    'Waiting Min',
    'Cost ($)',
    'Sessions',
    'Bottleneck',
  ];

  const rows = result.vehicleSummaries.map((v) => {
    const sessionStr =
      v.sessions.length === 0
        ? 'None'
        : v.sessions
            .map(
              (s) =>
                `C${s.chargerIndex + 1} ${formatSlotToTime(s.startSlot)}-${formatSlotToTime(s.endSlot)} (${s.energyKwh.toFixed(1)} kWh)`
            )
            .join('; ');

    return [
      result.strategy.toUpperCase(),
      v.vehicleId,
      v.name,
      v.priority,
      formatSlotToTime(v.arrivalSlot),
      formatSlotToTime(v.departureSlot),
      v.energyRequiredKwh.toFixed(2),
      v.energyDeliveredKwh.toFixed(2),
      v.unmetEnergyKwh.toFixed(2),
      (v.satisfactionRatio * 100).toFixed(1),
      v.deadlineMet ? 'Yes' : 'No',
      v.waitingMinutes,
      v.totalCost.toFixed(2),
      sessionStr,
      v.explanation.primaryBottleneck,
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [headers.map(escapeCsv).join(','), ...rows].join('\n');
}

export function generateSummaryReport(comp: ComparisonResult): string {
  const { scenario, fifo, ampfair, tradeOffs } = comp;
  const f = fifo.metrics;
  const a = ampfair.metrics;

  return `# AmpFair Simulation Summary: ${scenario.name}

## Site Configuration
- Chargers: ${scenario.site.chargerCount} x ${scenario.site.chargerMaxPowerKw} kW
- Grid Import Limit: ${scenario.site.gridLimitKw} kW
- Vehicles: ${scenario.vehicles.length}

## Strategy Comparison (FIFO vs. AmpFair)
| Metric | FIFO | AmpFair |
|---|---:|---:|
| Energy Delivered (kWh) | ${f.totalEnergyDeliveredKwh.toFixed(1)} | ${a.totalEnergyDeliveredKwh.toFixed(1)} |
| Unmet Demand (kWh) | ${f.totalUnmetEnergyKwh.toFixed(1)} | ${a.totalUnmetEnergyKwh.toFixed(1)} |
| Fully Charged Vehicles | ${f.vehiclesFullyCharged}/${f.vehiclesWithDemandCount} | ${a.vehiclesFullyCharged}/${a.vehiclesWithDemandCount} |
| Deadline Satisfaction (All) (%) | ${f.deadlineSatisfactionPct.toFixed(1)}% | ${a.deadlineSatisfactionPct.toFixed(1)}% |
| Feasible-Demand Deadlines (${a.individuallyFeasibleCount} feas., UB ${a.achievableDeadlinesUpperBound}) | ${f.feasibleDeadlineSatisfactionPct.toFixed(1)}% | ${a.feasibleDeadlineSatisfactionPct.toFixed(1)}% |
| Average Wait Time (min) | ${f.averageWaitingMinutes.toFixed(1)} | ${a.averageWaitingMinutes.toFixed(1)} |
| Peak Grid Demand (kW) | ${f.peakGridDemandKw.toFixed(1)} | ${a.peakGridDemandKw.toFixed(1)} |
| Estimated Cost ($) | $${f.estimatedCost.toFixed(2)} | $${a.estimatedCost.toFixed(2)} |
| Charger Utilization (%) | ${f.chargerUtilizationPct.toFixed(1)}% | ${a.chargerUtilizationPct.toFixed(1)}% |
| Jain's Fairness Index | ${f.jainsFairnessIndex.toFixed(3)} | ${a.jainsFairnessIndex.toFixed(3)} |

## Measured Trade-Offs
${tradeOffs.map((t) => `- ${t}`).join('\n')}
`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

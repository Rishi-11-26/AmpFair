import { AlertTriangle, CheckCircle2, Gauge, Plug, Scale, Zap } from 'lucide-react';
import type { ScenarioInput, StrategyResult, ValidationResult } from '../engine';

interface OverviewCardsProps {
  scenario: ScenarioInput;
  validation: ValidationResult;
  activeResult: StrategyResult | null;
}

export function OverviewCards({
  scenario,
  validation,
  activeResult,
}: OverviewCardsProps) {
  const m = activeResult?.metrics;
  const strategyLabel =
    activeResult?.strategy === 'fifo' ? 'FIFO Baseline' : 'AmpFair';

  const statusText = !validation.valid
    ? 'Invalid Input'
    : m && m.totalUnmetEnergyKwh > 0.1
      ? 'Constrained (Unmet Demand)'
      : 'Feasible (All Deadlines Met)';

  return (
    <section aria-label="Scenario Overview" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{scenario.name}</h2>
          <p className="text-xs text-slate-600">{scenario.description}</p>
        </div>
        <div className="flex items-center gap-2">
          {!validation.valid ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              {statusText}
            </span>
          ) : m && m.totalUnmetEnergyKwh > 0.1 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              {statusText}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {statusText}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard
          icon={<Plug className="h-4 w-4 text-slate-500" />}
          label="Site Infrastructure"
          value={`${scenario.site.chargerCount} x ${scenario.site.chargerMaxPowerKw} kW`}
          sub={`${scenario.vehicles.length} EVs scheduled`}
        />
        <KpiCard
          icon={<Zap className="h-4 w-4 text-slate-500" />}
          label="Grid Import Limit"
          value={`${scenario.site.gridLimitKw} kW`}
          sub={
            m
              ? `Peak ${m.peakGridDemandKw.toFixed(1)} kW (${m.gridUtilizationPct.toFixed(0)}%)`
              : '—'
          }
        />
        <KpiCard
          icon={<Gauge className="h-4 w-4 text-emerald-600" />}
          label={`Delivered (${strategyLabel})`}
          value={m ? `${m.totalEnergyDeliveredKwh.toFixed(1)} kWh` : '—'}
          sub={
            m ? `${m.totalUnmetEnergyKwh.toFixed(1)} kWh unmet` : 'Fix errors'
          }
        />
        <KpiCard
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          label="Deadline Satisfaction"
          value={m ? `${m.deadlineSatisfactionPct.toFixed(1)}%` : '—'}
          sub={
            m
              ? `${m.vehiclesFullyCharged}/${m.vehiclesWithDemandCount} EVs full`
              : '—'
          }
        />
        <KpiCard
          icon={<Scale className="h-4 w-4 text-emerald-600" />}
          label="Jain's Fairness"
          value={m ? m.jainsFairnessIndex.toFixed(3) : '—'}
          sub={m ? `Avg wait ${m.averageWaitingMinutes.toFixed(0)} min` : '—'}
        />
        <KpiCard
          icon={<Zap className="h-4 w-4 text-slate-500" />}
          label="Estimated Cost"
          value={m ? `$${m.estimatedCost.toFixed(2)}` : '—'}
          sub={
            m
              ? `Charger util ${m.chargerUtilizationPct.toFixed(1)}%`
              : '—'
          }
        />
      </div>
    </section>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-1.5 text-lg font-bold tracking-tight text-slate-900">
        {value}
      </div>
      <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
    </div>
  );
}

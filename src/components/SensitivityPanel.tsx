import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  runChargerSensitivity,
  runGridSensitivity,
  type ScenarioInput,
} from '../engine';

interface SensitivityPanelProps {
  scenario: ScenarioInput;
  valid: boolean;
}

export function SensitivityPanel({ scenario, valid }: SensitivityPanelProps) {
  const [sweepType, setSweepType] = useState<'grid' | 'chargers'>('grid');

  const points = useMemo(() => {
    if (!valid) return [];
    return sweepType === 'grid'
      ? runGridSensitivity(scenario, 6)
      : runChargerSensitivity(scenario);
  }, [scenario, valid, sweepType]);

  return (
    <section
      aria-label="Sensitivity Analysis"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Infrastructure Sensitivity Analysis
          </h3>
          <p className="text-xs text-slate-500">
            Sweeps grid import limit or charger count to show how deadline satisfaction responds under FIFO vs. AmpFair.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setSweepType('grid')}
            className={`rounded px-2.5 py-1 text-xs font-semibold ${
              sweepType === 'grid'
                ? 'bg-slate-800 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Grid Limit (kW)
          </button>
          <button
            type="button"
            onClick={() => setSweepType('chargers')}
            className={`rounded px-2.5 py-1 text-xs font-semibold ${
              sweepType === 'chargers'
                ? 'bg-slate-800 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Charger Count
          </button>
        </div>
      </div>

      {!valid ? (
        <p className="mt-3 text-xs text-slate-500">
          Fix input validation errors to run sensitivity sweep.
        </p>
      ) : (
        <div className="mt-3 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={points}
              margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <YAxis
                domain={[0, 100]}
                unit="%"
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <Tooltip
                contentStyle={{
                  fontSize: '12px',
                  borderRadius: '6px',
                  borderColor: '#cbd5e1',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="ampfairDeadlinePct"
                name="AmpFair Deadline Satisfaction (%)"
                stroke="#047857"
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="fifoDeadlinePct"
                name="FIFO Deadline Satisfaction (%)"
                stroke="#475569"
                strokeWidth={2}
                strokeDasharray="4 4"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

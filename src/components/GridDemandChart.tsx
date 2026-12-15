import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { StrategyResult } from '../engine';

interface GridDemandChartProps {
  result: StrategyResult;
}

export function GridDemandChart({ result }: GridDemandChartProps) {
  const data = result.slotStates.map((s) => ({
    time: s.timeLabel,
    baseLoad: Number(s.baseLoadKw.toFixed(1)),
    chargingLoad: Number(s.chargingLoadKw.toFixed(1)),
    totalLoad: Number(s.totalLoadKw.toFixed(1)),
    gridLimit: s.gridLimitKw,
  }));

  const gridLimit = result.slotStates[0]?.gridLimitKw ?? 100;
  const peakSlot = result.slotStates.reduce(
    (best, cur) => (cur.totalLoadKw > best.totalLoadKw ? cur : best),
    result.slotStates[0]!
  );

  return (
    <section
      aria-label="Grid Demand Profile"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            24-Hour Site Grid Demand (
            {result.strategy === 'ampfair' ? 'AmpFair' : 'FIFO Baseline'})
          </h3>
          <p className="text-xs text-slate-500">
            Peak total load: {peakSlot.totalLoadKw.toFixed(1)} kW at{' '}
            {peakSlot.timeLabel} (limit: {gridLimit} kW)
          </p>
        </div>
      </div>

      <div className="mt-3 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 18, right: 16, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="time"
              interval={11}
              tick={{ fontSize: 11, fill: '#64748b' }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              unit=" kW"
              domain={[0, Math.ceil(gridLimit * 1.15)]}
            />
            <Tooltip
              contentStyle={{
                fontSize: '12px',
                borderRadius: '6px',
                borderColor: '#cbd5e1',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Area
              type="monotone"
              dataKey="baseLoad"
              stackId="1"
              name="Base Load (kW)"
              fill="#cbd5e1"
              stroke="#64748b"
            />
            <Area
              type="monotone"
              dataKey="chargingLoad"
              stackId="1"
              name="EV Charging (kW)"
              fill={result.strategy === 'ampfair' ? '#10b981' : '#475569'}
              stroke={result.strategy === 'ampfair' ? '#047857' : '#1e293b'}
            />
            <Line
              type="monotone"
              dataKey="totalLoad"
              name="Total Load (kW)"
              stroke="#0f172a"
              strokeWidth={1.5}
              dot={false}
            />
            <ReferenceLine
              y={gridLimit}
              stroke="#e11d48"
              strokeDasharray="5 5"
              strokeWidth={2}
              label={{
                value: `Grid Limit (${gridLimit} kW)`,
                position: 'insideBottomRight',
                dy: -2,
                fill: '#e11d48',
                fontSize: 11,
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

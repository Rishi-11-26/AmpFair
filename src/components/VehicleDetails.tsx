import { formatSlotToTime, type StrategyResult } from '../engine';

interface VehicleDetailsProps {
  result: StrategyResult;
  selectedVehicleId: string | null;
  onSelectVehicle: (id: string) => void;
}

export function VehicleDetails({
  result,
  selectedVehicleId,
  onSelectVehicle,
}: VehicleDetailsProps) {
  const selected =
    result.vehicleSummaries.find((v) => v.vehicleId === selectedVehicleId) ??
    result.vehicleSummaries[0] ??
    null;

  return (
    <section
      aria-label="Vehicle-Level Decision Explanations"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Vehicle-Level Details & Causal Explanations (
            {result.strategy === 'ampfair' ? 'AmpFair' : 'FIFO'})
          </h3>
          <p className="text-xs text-slate-500">
            Select any vehicle to inspect its charging sessions, SoC outcome, and constraint explanation.
          </p>
        </div>

        {result.vehicleSummaries.length > 0 && (
          <select
            aria-label="Select Vehicle for Explanation"
            value={selected?.vehicleId ?? ''}
            onChange={(e) => onSelectVehicle(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
          >
            {result.vehicleSummaries.map((v) => (
              <option key={v.vehicleId} value={v.vehicleId}>
                {v.name} ({v.deadlineMet ? 'Met' : 'Unmet'})
              </option>
            ))}
          </select>
        )}
      </div>

      {!selected ? (
        <p className="mt-3 text-xs text-slate-500">No vehicles in scenario.</p>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900 text-sm">
                {selected.name}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-semibold ${
                  selected.deadlineMet
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {selected.deadlineMet ? 'Deadline Met' : 'Unmet Demand'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-slate-700">
              <div>
                <span className="text-slate-500">Window:</span>{' '}
                {formatSlotToTime(selected.arrivalSlot)} –{' '}
                {formatSlotToTime(selected.departureSlot)}
              </div>
              <div>
                <span className="text-slate-500">Priority:</span>{' '}
                <span className="capitalize">{selected.priority}</span>
              </div>
              <div>
                <span className="text-slate-500">SoC:</span>{' '}
                {selected.initialSocPct}% → {selected.finalSocPct.toFixed(1)}% (target{' '}
                {selected.targetSocPct}%)
              </div>
              <div>
                <span className="text-slate-500">Energy:</span>{' '}
                {selected.energyDeliveredKwh.toFixed(1)} /{' '}
                {selected.energyRequiredKwh.toFixed(1)} kWh
              </div>
              <div>
                <span className="text-slate-500">Wait Time:</span>{' '}
                {selected.waitingMinutes} min
              </div>
              <div>
                <span className="text-slate-500">Est. Cost:</span> $
                {selected.totalCost.toFixed(2)}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className="font-semibold text-slate-700 mb-1">
                Charging Sessions ({selected.sessions.length})
              </div>
              {selected.sessions.length === 0 ? (
                <div className="text-slate-500">No charging sessions allocated.</div>
              ) : (
                <ul className="space-y-1">
                  {selected.sessions.map((s, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between rounded bg-white px-2 py-1 border border-slate-200 font-mono"
                    >
                      <span>
                        Charger #{s.chargerIndex + 1} ·{' '}
                        {formatSlotToTime(s.startSlot)}–
                        {formatSlotToTime(s.endSlot)}
                      </span>
                      <span>
                        {s.energyKwh.toFixed(1)} kWh ({s.avgPowerKw.toFixed(1)} kW)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-2.5 rounded-md border border-slate-200 p-3 text-xs">
            <div className="font-semibold text-slate-900 text-sm">
              Decision Explanation
            </div>
            <div>
              <span className="font-semibold text-slate-700">Outcome: </span>
              <span className="text-slate-600">{selected.explanation.summary}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700">Start Timing: </span>
              <span className="text-slate-600">
                {selected.explanation.startReason}
              </span>
            </div>
            <div>
              <span className="font-semibold text-slate-700">
                Deadline Assessment:{' '}
              </span>
              <span className="text-slate-600">
                {selected.explanation.deadlineStatus}
              </span>
            </div>
            {selected.explanation.bottleneckReason && (
              <div className="rounded bg-rose-50 border border-rose-200 p-2 text-rose-800">
                <span className="font-semibold">Bottleneck: </span>
                {selected.explanation.bottleneckReason}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

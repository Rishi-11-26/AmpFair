import { SLOTS_PER_DAY, formatSlotToTime, type StrategyResult } from '../engine';

interface ScheduleTimelineProps {
  result: StrategyResult;
  selectedVehicleId: string | null;
  onSelectVehicle: (id: string) => void;
}

const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

export function ScheduleTimeline({
  result,
  selectedVehicleId,
  onSelectVehicle,
}: ScheduleTimelineProps) {
  const isAmpFair = result.strategy === 'ampfair';

  return (
    <section
      aria-label="24-Hour Charging Schedule Timeline"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            24-Hour Charging Timeline ({isAmpFair ? 'AmpFair' : 'FIFO Baseline'})
          </h3>
          <p className="text-xs text-slate-500">
            Shaded bar = parked availability window; solid blocks = active charging sessions with charger #; red line = departure deadline.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-200 border border-slate-300" />
            Parked
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className={`h-2.5 w-2.5 rounded-xs ${
                isAmpFair ? 'bg-emerald-600' : 'bg-slate-700'
              }`}
            />
            Charging
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-0.5 bg-rose-600" />
            Deadline
          </span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <div className="min-w-[680px]">
          {/* Time axis header */}
          <div className="flex items-center text-[11px] text-slate-500 pb-1.5">
            <div className="w-44 shrink-0 font-medium">Vehicle</div>
            <div className="relative flex-1 h-4">
              {HOUR_TICKS.map((h) => (
                <span
                  key={h}
                  style={{ left: `${(h / 24) * 100}%` }}
                  className={`absolute font-mono ${
                    h === 0
                      ? 'translate-x-0'
                      : h === 24
                        ? '-translate-x-full'
                        : '-translate-x-1/2'
                  }`}
                >
                  {String(h).padStart(2, '0')}:00
                </span>
              ))}
            </div>
            <div className="w-28 shrink-0 text-right font-medium">Delivered</div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-slate-100">
            {result.vehicleSummaries.map((v) => {
              const winLeft = (v.arrivalSlot / SLOTS_PER_DAY) * 100;
              const winWidth =
                ((v.departureSlot - v.arrivalSlot) / SLOTS_PER_DAY) * 100;
              const depLeft = (v.departureSlot / SLOTS_PER_DAY) * 100;
              const isSelected = v.vehicleId === selectedVehicleId;

              return (
                <div
                  key={v.vehicleId}
                  onClick={() => onSelectVehicle(v.vehicleId)}
                  className={`flex items-center py-1.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="w-44 shrink-0 pr-2">
                    <div className="truncate text-xs font-medium text-slate-900">
                      {v.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatSlotToTime(v.arrivalSlot)}–
                      {formatSlotToTime(v.departureSlot)} · {v.priority}
                    </div>
                  </div>

                  <div className="relative flex-1 h-7 rounded bg-slate-50 border border-slate-100">
                    {/* Parked window */}
                    <div
                      style={{ left: `${winLeft}%`, width: `${winWidth}%` }}
                      className="absolute top-1 bottom-1 rounded-xs bg-slate-200/80 border border-slate-300/70"
                      title={`Parked ${formatSlotToTime(v.arrivalSlot)}–${formatSlotToTime(v.departureSlot)}`}
                    />

                    {/* Charging sessions */}
                    {v.sessions.map((s, idx) => {
                      const left = (s.startSlot / SLOTS_PER_DAY) * 100;
                      const width =
                        ((s.endSlot - s.startSlot) / SLOTS_PER_DAY) * 100;
                      return (
                        <div
                          key={idx}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          className={`absolute top-1 bottom-1 rounded-xs flex items-center justify-center overflow-hidden text-[10px] font-semibold text-white ${
                            isAmpFair ? 'bg-emerald-600' : 'bg-slate-700'
                          }`}
                          title={`Charger #${s.chargerIndex + 1}: ${formatSlotToTime(s.startSlot)}–${formatSlotToTime(s.endSlot)} (${s.energyKwh.toFixed(1)} kWh, avg ${s.avgPowerKw.toFixed(1)} kW)`}
                        >
                          {width > 4 ? `C${s.chargerIndex + 1}` : ''}
                        </div>
                      );
                    })}

                    {/* Departure deadline marker */}
                    <div
                      style={{ left: `${depLeft}%` }}
                      className="absolute top-0 bottom-0 w-0.5 bg-rose-600"
                      title={`Deadline: ${formatSlotToTime(v.departureSlot)}`}
                    />
                  </div>

                  <div className="w-28 shrink-0 pl-2 text-right">
                    <div className="text-xs font-mono font-semibold text-slate-900">
                      {v.energyDeliveredKwh.toFixed(1)}/{v.energyRequiredKwh.toFixed(1)} kWh
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        v.deadlineMet ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {v.deadlineMet
                        ? 'Met'
                        : `-${v.unmetEnergyKwh.toFixed(1)} kWh`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

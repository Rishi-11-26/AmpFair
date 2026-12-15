import { useState } from 'react';
import { AlertCircle, Play, Plus, Trash2 } from 'lucide-react';
import {
  expandHourlyToSlots,
  generateTimeOptions,
  type ScenarioInput,
  type SiteConfig,
  type ValidationResult,
  type VehicleInput,
  type VehiclePriority,
} from '../engine';

interface ScenarioConfigProps {
  scenario: ScenarioInput;
  validation: ValidationResult;
  onUpdateSite: (patch: Partial<SiteConfig>) => void;
  onAddVehicle: (v: VehicleInput) => void;
  onUpdateVehicle: (id: string, patch: Partial<VehicleInput>) => void;
  onRemoveVehicle: (id: string) => void;
  onRunSimulation: () => void;
}

const ARRIVAL_OPTIONS = generateTimeOptions(false);
const DEPARTURE_OPTIONS = generateTimeOptions(true).slice(1);

export function ScenarioConfig({
  scenario,
  validation,
  onUpdateSite,
  onAddVehicle,
  onUpdateVehicle,
  onRemoveVehicle,
  onRunSimulation,
}: ScenarioConfigProps) {
  const [newName, setNewName] = useState('New EV');
  const [newArrival, setNewArrival] = useState('09:00');
  const [newDeparture, setNewDeparture] = useState('17:00');
  const [newCap, setNewCap] = useState(65);
  const [newInitSoc, setNewInitSoc] = useState(30);
  const [newTargetSoc, setNewTargetSoc] = useState(80);
  const [newPower, setNewPower] = useState(11);
  const [newPriority, setNewPriority] = useState<VehiclePriority>('normal');
  const [showHourlyEditor, setShowHourlyEditor] = useState(false);

  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `ev-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    onAddVehicle({
      id,
      name: newName.trim() || `EV ${scenario.vehicles.length + 1}`,
      arrivalTime: newArrival,
      departureTime: newDeparture,
      batteryCapacityKwh: Number(newCap),
      initialSocPct: Number(newInitSoc),
      targetSocPct: Number(newTargetSoc),
      maxChargePowerKw: Number(newPower),
      priority: newPriority,
    });
  };

  // Extract 24 hourly values (every 4th slot) for compact editing
  const hourlyBase = Array.from(
    { length: 24 },
    (_, h) => scenario.site.baseLoadKw[h * 4] ?? 0
  );
  const hourlyTariff = Array.from(
    { length: 24 },
    (_, h) => scenario.site.tariffPerKwh[h * 4] ?? 0
  );

  const updateHourlyBase = (hour: number, val: number) => {
    const next = [...hourlyBase];
    next[hour] = Number.isFinite(val) ? val : 0;
    onUpdateSite({ baseLoadKw: expandHourlyToSlots(next) });
  };

  const updateHourlyTariff = (hour: number, val: number) => {
    const next = [...hourlyTariff];
    next[hour] = Number.isFinite(val) ? val : 0;
    onUpdateSite({ tariffPerKwh: expandHourlyToSlots(next) });
  };

  return (
    <section aria-label="Scenario Configuration" className="space-y-4">
      {validation.errors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4" />
            Input Validation Errors ({validation.errors.length})
          </div>
          <ul className="mt-1.5 list-disc pl-5 text-xs space-y-0.5">
            {validation.errors.map((err, idx) => (
              <li key={idx}>{err.message}</li>
            ))}
          </ul>
        </div>
      )}

      {validation.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
          {validation.warnings.map((w, idx) => (
            <div key={idx}>{w.message}</div>
          ))}
        </div>
      )}

      {/* Site Infrastructure */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            Site Infrastructure & Grid Constraints
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHourlyEditor((s) => !s)}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {showHourlyEditor ? 'Hide 24h Load & Tariff' : 'Edit 24h Load & Tariff'}
            </button>
            <button
              type="button"
              onClick={onRunSimulation}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Play className="h-3.5 w-3.5" />
              Run Simulation
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="charger-count"
              className="block text-xs font-medium text-slate-600"
            >
              Number of Chargers
            </label>
            <input
              id="charger-count"
              type="number"
              min={1}
              max={100}
              value={scenario.site.chargerCount}
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                onUpdateSite({ chargerCount: Number.isNaN(parsed) ? 0 : parsed });
              }}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="charger-power"
              className="block text-xs font-medium text-slate-600"
            >
              Charger Max Power (kW)
            </label>
            <input
              id="charger-power"
              type="number"
              step="0.1"
              min={1.4}
              max={350}
              value={scenario.site.chargerMaxPowerKw}
              onChange={(e) =>
                onUpdateSite({
                  chargerMaxPowerKw: parseFloat(e.target.value) || 0,
                })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="grid-limit"
              className="block text-xs font-medium text-slate-600"
            >
              Max Grid Import Capacity (kW)
            </label>
            <input
              id="grid-limit"
              type="number"
              min={1}
              max={5000}
              value={scenario.site.gridLimitKw}
              onChange={(e) =>
                onUpdateSite({ gridLimitKw: parseFloat(e.target.value) || 0 })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        {showHourlyEditor && (
          <div className="mt-4 overflow-x-auto border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs text-slate-500">
              Hourly Base Load (kW) and Electricity Tariff ($/kWh) applied across each hour&apos;s four 15-min slots:
            </p>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
              {hourlyBase.map((baseVal, h) => (
                <div key={h} className="rounded border border-slate-200 p-1.5 text-center">
                  <div className="text-[11px] font-semibold text-slate-600">
                    {String(h).padStart(2, '0')}:00
                  </div>
                  <input
                    type="number"
                    aria-label={`Base load hour ${h}`}
                    min={0}
                    value={baseVal}
                    onChange={(e) => updateHourlyBase(h, parseFloat(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-200 px-1 py-0.5 text-xs text-slate-900"
                    title="Base load (kW)"
                  />
                  <input
                    type="number"
                    aria-label={`Tariff hour ${h}`}
                    min={0}
                    step="0.01"
                    value={hourlyTariff[h]}
                    onChange={(e) => updateHourlyTariff(h, parseFloat(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-200 px-1 py-0.5 text-xs text-emerald-700"
                    title="Tariff ($/kWh)"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Vehicle Fleet Table + Add Form */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">
          Vehicle Fleet ({scenario.vehicles.length})
        </h3>

        <form
          onSubmit={handleAddVehicle}
          className="mt-3 grid grid-cols-2 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4 lg:grid-cols-9"
        >
          <input
            type="text"
            aria-label="New vehicle name"
            placeholder="Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          />
          <select
            aria-label="New vehicle arrival"
            value={newArrival}
            onChange={(e) => setNewArrival(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            {ARRIVAL_OPTIONS.map((t) => (
              <option key={t} value={t}>
                Arr {t}
              </option>
            ))}
          </select>
          <select
            aria-label="New vehicle departure"
            value={newDeparture}
            onChange={(e) => setNewDeparture(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            {DEPARTURE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                Dep {t}
              </option>
            ))}
          </select>
          <input
            type="number"
            aria-label="New vehicle battery kWh"
            min={5}
            max={300}
            value={newCap}
            onChange={(e) => setNewCap(parseFloat(e.target.value) || 0)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            title="Battery Capacity (kWh)"
          />
          <input
            type="number"
            aria-label="New vehicle initial SoC"
            min={0}
            max={100}
            value={newInitSoc}
            onChange={(e) => setNewInitSoc(parseFloat(e.target.value) || 0)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            title="Initial SoC (%)"
          />
          <input
            type="number"
            aria-label="New vehicle target SoC"
            min={0}
            max={100}
            value={newTargetSoc}
            onChange={(e) => setNewTargetSoc(parseFloat(e.target.value) || 0)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            title="Target SoC (%)"
          />
          <input
            type="number"
            aria-label="New vehicle max kW"
            min={1.4}
            max={350}
            step="0.1"
            value={newPower}
            onChange={(e) => setNewPower(parseFloat(e.target.value) || 0)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            title="Max Charge Power (kW)"
          />
          <select
            aria-label="New vehicle priority"
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as VehiclePriority)}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Add EV
          </button>
        </form>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-2 font-medium">Vehicle</th>
                <th className="py-2 px-2 font-medium">Arrival</th>
                <th className="py-2 px-2 font-medium">Departure</th>
                <th className="py-2 px-2 font-medium">Battery (kWh)</th>
                <th className="py-2 px-2 font-medium">Init SoC %</th>
                <th className="py-2 px-2 font-medium">Target SoC %</th>
                <th className="py-2 px-2 font-medium">Req (kWh)</th>
                <th className="py-2 px-2 font-medium">Max kW</th>
                <th className="py-2 px-2 font-medium">Priority</th>
                <th className="py-2 pl-2 font-medium text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scenario.vehicles.map((v) => {
                const reqKwh = Math.max(
                  0,
                  (v.batteryCapacityKwh * (v.targetSocPct - v.initialSocPct)) / 100
                );
                return (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="py-1.5 pr-2">
                      <input
                        type="text"
                        value={v.name}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, { name: e.target.value })
                        }
                        className="w-36 rounded border border-slate-200 px-1.5 py-1 text-xs"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <select
                        value={v.arrivalTime}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, { arrivalTime: e.target.value })
                        }
                        className="rounded border border-slate-200 px-1.5 py-1 text-xs"
                      >
                        {ARRIVAL_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 px-2">
                      <select
                        value={v.departureTime}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, { departureTime: e.target.value })
                        }
                        className="rounded border border-slate-200 px-1.5 py-1 text-xs"
                      >
                        {DEPARTURE_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={v.batteryCapacityKwh}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, {
                            batteryCapacityKwh: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-xs"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={v.initialSocPct}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, {
                            initialSocPct: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-14 rounded border border-slate-200 px-1.5 py-1 text-xs"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={v.targetSocPct}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, {
                            targetSocPct: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-14 rounded border border-slate-200 px-1.5 py-1 text-xs"
                      />
                    </td>
                    <td className="py-1.5 px-2 font-mono text-slate-700">
                      {reqKwh.toFixed(1)}
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min={1.4}
                        max={350}
                        step="0.1"
                        value={v.maxChargePowerKw}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, {
                            maxChargePowerKw: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-14 rounded border border-slate-200 px-1.5 py-1 text-xs"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <select
                        value={v.priority}
                        onChange={(e) =>
                          onUpdateVehicle(v.id, {
                            priority: e.target.value as VehiclePriority,
                          })
                        }
                        className="rounded border border-slate-200 px-1.5 py-1 text-xs"
                      >
                        <option value="high">High</option>
                        <option value="normal">Normal</option>
                        <option value="low">Low</option>
                      </select>
                    </td>
                    <td className="py-1.5 pl-2 text-right">
                      <button
                        type="button"
                        aria-label={`Remove ${v.name}`}
                        onClick={() => onRemoveVehicle(v.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

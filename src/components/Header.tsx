import { Download, FileText, RotateCcw, Zap } from 'lucide-react';
import { PRESET_SCENARIOS, type StrategyId } from '../engine';

interface HeaderProps {
  activePresetId: string;
  activeStrategy: StrategyId;
  onSelectPreset: (id: string) => void;
  onSelectStrategy: (s: StrategyId) => void;
  onReset: () => void;
  onExportCsv: () => void;
  onExportSummary: () => void;
  canExport: boolean;
}

export function Header({
  activePresetId,
  activeStrategy,
  onSelectPreset,
  onSelectStrategy,
  onReset,
  onExportCsv,
  onExportSummary,
  canExport,
}: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                AmpFair
              </h1>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                Planning & Simulation Prototype
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Deadline-aware, fairness-conscious EV charging scheduler (24h / 15-min slots)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="preset-select">
            Preset Scenario
          </label>
          <select
            id="preset-select"
            aria-label="Preset Scenario"
            value={activePresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 shadow-xs focus:border-emerald-600 focus:outline-none"
          >
            {PRESET_SCENARIOS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div
            className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5"
            role="group"
            aria-label="Active Strategy"
          >
            <button
              type="button"
              onClick={() => onSelectStrategy('ampfair')}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeStrategy === 'ampfair'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              AmpFair
            </button>
            <button
              type="button"
              onClick={() => onSelectStrategy('fifo')}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeStrategy === 'fifo'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              FIFO Baseline
            </button>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={onExportSummary}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" />
            Summary
          </button>
        </div>
      </div>
    </header>
  );
}

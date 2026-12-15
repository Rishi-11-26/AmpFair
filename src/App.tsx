import { Suspense, lazy, useState } from 'react';
import type { StrategyId } from './engine';
import { useScenario } from './hooks/useScenario';
import {
  downloadTextFile,
  generateScheduleCsv,
  generateSummaryReport,
} from './utils/export';
import { Header } from './components/Header';
import { OverviewCards } from './components/OverviewCards';
import { ScenarioConfig } from './components/ScenarioConfig';
import { ScheduleTimeline } from './components/ScheduleTimeline';
import { StrategyComparison } from './components/StrategyComparison';
import { VehicleDetails } from './components/VehicleDetails';

const GridDemandChart = lazy(() =>
  import('./components/GridDemandChart').then((m) => ({
    default: m.GridDemandChart,
  }))
);
const SensitivityPanel = lazy(() =>
  import('./components/SensitivityPanel').then((m) => ({
    default: m.SensitivityPanel,
  }))
);

function ChartFallback({ label }: { label: string }) {
  return (
    <div className="flex h-72 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-500">
      Loading {label}…
    </div>
  );
}

export function App() {
  const {
    scenario,
    validation,
    comparison,
    loadPreset,
    resetScenario,
    updateSite,
    addVehicle,
    updateVehicle,
    removeVehicle,
    triggerRun,
  } = useScenario();

  const [activeStrategy, setActiveStrategy] = useState<StrategyId>('ampfair');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null
  );

  const activeResult = comparison
    ? activeStrategy === 'fifo'
      ? comparison.fifo
      : comparison.ampfair
    : null;

  const handleExportCsv = () => {
    if (!activeResult) return;
    const csv = generateScheduleCsv(activeResult);
    downloadTextFile(
      `ampfair-${scenario.id}-${activeStrategy}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const handleExportSummary = () => {
    if (!comparison) return;
    const md = generateSummaryReport(comparison);
    downloadTextFile(
      `ampfair-${scenario.id}-summary.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activePresetId={scenario.id}
        activeStrategy={activeStrategy}
        onSelectPreset={(id) => {
          loadPreset(id);
          setSelectedVehicleId(null);
        }}
        onSelectStrategy={setActiveStrategy}
        onReset={() => {
          resetScenario();
          setSelectedVehicleId(null);
        }}
        onExportCsv={handleExportCsv}
        onExportSummary={handleExportSummary}
        canExport={Boolean(comparison)}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        <OverviewCards
          scenario={scenario}
          validation={validation}
          activeResult={activeResult}
        />

        <ScenarioConfig
          scenario={scenario}
          validation={validation}
          onUpdateSite={updateSite}
          onAddVehicle={addVehicle}
          onUpdateVehicle={updateVehicle}
          onRemoveVehicle={removeVehicle}
          onRunSimulation={triggerRun}
        />

        {comparison && activeResult && (
          <>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-slate-800">FIFO</strong> serves earliest arrivals first.{' '}
                <strong className="text-emerald-700">AmpFair</strong> prioritizes deadline urgency, fairness deficit, anti-starvation, and off-peak tariffs while respecting all grid &amp; charger limits.
              </span>
              <span className="text-slate-500">
                Jain&apos;s Fairness (0–1): 1.000 = equal satisfaction across EVs with demand.
              </span>
            </div>

            <ScheduleTimeline
              result={activeResult}
              selectedVehicleId={selectedVehicleId}
              onSelectVehicle={setSelectedVehicleId}
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Suspense fallback={<ChartFallback label="Grid Demand Chart" />}>
                <GridDemandChart result={activeResult} />
              </Suspense>
              <StrategyComparison comparison={comparison} />
            </div>

            <VehicleDetails
              result={activeResult}
              selectedVehicleId={selectedVehicleId}
              onSelectVehicle={setSelectedVehicleId}
            />

            <Suspense fallback={<ChartFallback label="Sensitivity Analysis" />}>
              <SensitivityPanel scenario={scenario} valid={validation.valid} />
            </Suspense>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        AmpFair Simulation &amp; Planning Prototype — Deterministic 24-hour (15-min slot) scheduler. Not a certified real-time grid controller.
      </footer>
    </div>
  );
}

export default App;

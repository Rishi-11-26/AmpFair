import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PRESET_SCENARIOS,
  runComparison,
  validateScenario,
  type ComparisonResult,
  type ScenarioInput,
  type SiteConfig,
  type ValidationResult,
  type VehicleInput,
} from '../engine';
import {
  clearPersistedScenario,
  loadPersistedScenario,
  savePersistedScenario,
} from '../utils/storage';

export function useScenario() {
  const [scenario, setScenario] = useState<ScenarioInput>(() => {
    return loadPersistedScenario() ?? structuredClone(PRESET_SCENARIOS[0]!);
  });

  const [runCounter, setRunCounter] = useState(0);

  useEffect(() => {
    savePersistedScenario(scenario);
  }, [scenario]);

  const validation: ValidationResult = useMemo(
    () => validateScenario(scenario),
    [scenario]
  );

  // Always recompute synchronously when valid so UI never displays stale results
  const comparison: ComparisonResult | null = useMemo(() => {
    void runCounter;
    if (!validation.valid) return null;
    return runComparison(scenario);
  }, [scenario, validation.valid, runCounter]);

  const loadPreset = useCallback((presetId: string) => {
    const found = PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (found) {
      setScenario(structuredClone(found));
      setRunCounter((c) => c + 1);
    }
  }, []);

  const resetScenario = useCallback(() => {
    clearPersistedScenario();
    const matchingPreset =
      PRESET_SCENARIOS.find((p) => p.id === scenario.id) ?? PRESET_SCENARIOS[0]!;
    setScenario(structuredClone(matchingPreset));
    setRunCounter((c) => c + 1);
  }, [scenario.id]);

  const updateSite = useCallback((patch: Partial<SiteConfig>) => {
    setScenario((prev) => ({
      ...prev,
      site: { ...prev.site, ...patch },
    }));
  }, []);

  const addVehicle = useCallback((vehicle: VehicleInput) => {
    setScenario((prev) => ({
      ...prev,
      vehicles: [...prev.vehicles, vehicle],
    }));
  }, []);

  const updateVehicle = useCallback((id: string, patch: Partial<VehicleInput>) => {
    setScenario((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }));
  }, []);

  const removeVehicle = useCallback((id: string) => {
    setScenario((prev) => ({
      ...prev,
      vehicles: prev.vehicles.filter((v) => v.id !== id),
    }));
  }, []);

  const triggerRun = useCallback(() => {
    setRunCounter((c) => c + 1);
  }, []);

  return {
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
  };
}

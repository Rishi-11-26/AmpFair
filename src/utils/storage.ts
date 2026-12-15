import type { ScenarioInput } from '../engine';

const STORAGE_KEY = 'ampfair.activeScenario.v1';

export function loadPersistedScenario(): ScenarioInput | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScenarioInput;
    if (
      parsed &&
      typeof parsed.id === 'string' &&
      parsed.site &&
      Array.isArray(parsed.vehicles)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function savePersistedScenario(scenario: ScenarioInput): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scenario));
  } catch {
    // Ignore quota or private-browsing storage errors
  }
}

export function clearPersistedScenario(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

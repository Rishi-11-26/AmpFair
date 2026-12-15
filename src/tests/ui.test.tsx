import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { PRESET_SCENARIOS, runStrategy } from '../engine';
import { generateScheduleCsv } from '../utils/export';

describe('AmpFair UI Workflows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('loads presets, switches strategies, and renders comparison', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'Apartment Complex' })
    ).toBeInTheDocument();

    const select = screen.getByLabelText('Preset Scenario');
    await user.selectOptions(select, 'university-campus');
    expect(
      screen.getByRole('heading', { name: 'University Campus' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Vehicle Fleet \(12\)/)).toBeInTheDocument();

    const compSection = screen.getByLabelText('Strategy Comparison');
    expect(
      within(compSection).getByText("Jain's Fairness Index")
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'FIFO Baseline' }));
    expect(
      screen.getByText(/24-Hour Charging Timeline \(FIFO Baseline\)/)
    ).toBeInTheDocument();
  }, 15000);

  it('supports adding and removing vehicles and persists to localStorage', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText(/Vehicle Fleet \(10\)/)).toBeInTheDocument();

    const nameInput = screen.getByLabelText('New vehicle name');
    fireEvent.change(nameInput, { target: { value: 'Test Cybertruck' } });
    fireEvent.submit(nameInput.closest('form')!);

    expect(screen.getByText(/Vehicle Fleet \(11\)/)).toBeInTheDocument();
    const stored = window.localStorage.getItem('ampfair.activeScenario.v1');
    expect(stored).toContain('Test Cybertruck');

    await user.click(screen.getByLabelText('Remove Test Cybertruck'));
    expect(screen.getByText(/Vehicle Fleet \(10\)/)).toBeInTheDocument();
  }, 15000);

  it('displays validation errors and hides stale schedules on invalid input', () => {
    render(<App />);

    const chargerInput = screen.getByLabelText('Number of Chargers');
    fireEvent.change(chargerInput, { target: { value: '0' } });

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Input Validation Errors/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Strategy Comparison')).not.toBeInTheDocument();
  }, 15000);

  it('generates valid CSV export and triggers download', async () => {
    const user = userEvent.setup();
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    const createMock = vi.fn(() => 'blob:mock');
    const revokeMock = vi.fn();
    URL.createObjectURL = createMock;
    URL.revokeObjectURL = revokeMock;

    try {
      render(<App />);
      await user.click(screen.getByRole('button', { name: 'Export CSV' }));
      expect(createMock).toHaveBeenCalledTimes(1);

      const res = runStrategy(PRESET_SCENARIOS[0]!, 'ampfair');
      const csv = generateScheduleCsv(res);
      expect(csv).toContain('Strategy,Vehicle ID,Vehicle Name');
      expect(csv).toContain('AMPFAIR,apt-1');
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  }, 15000);
});

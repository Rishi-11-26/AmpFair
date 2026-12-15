import { SLOT_MINUTES, SLOTS_PER_DAY } from './constants';

/**
 * Parses HH:MM into a 15-minute slot index [0..96].
 * Returns null if format is invalid or not aligned to 15-minute boundaries?
 * Note: We round/validate 15-minute alignment in validation, or allow any HH:MM and snap?
 * Strict 15-min alignment (00, 15, 30, 45) ensures exact reproducibility.
 */
export function parseTimeToSlot(time: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  if (hours === 24 && minutes === 0) return SLOTS_PER_DAY;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  if (minutes % SLOT_MINUTES !== 0) return null;
  return hours * 4 + minutes / SLOT_MINUTES;
}

/**
 * Formats a slot index [0..96] into HH:MM.
 */
export function formatSlotToTime(slot: number): string {
  const clamped = Math.max(0, Math.min(SLOTS_PER_DAY, Math.round(slot)));
  if (clamped === SLOTS_PER_DAY) return '24:00';
  const totalMinutes = clamped * SLOT_MINUTES;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function slotsToMinutes(slots: number): number {
  return slots * SLOT_MINUTES;
}

export function generateTimeOptions(includeEndOfDay = false): string[] {
  const maxSlot = includeEndOfDay ? SLOTS_PER_DAY : SLOTS_PER_DAY - 1;
  const options: string[] = [];
  for (let s = 0; s <= maxSlot; s++) {
    options.push(formatSlotToTime(s));
  }
  return options;
}

export function expandHourlyToSlots(hourly24: number[]): number[] {
  if (hourly24.length !== 24) {
    throw new Error(`Expected 24 hourly values, got ${hourly24.length}`);
  }
  const slots: number[] = [];
  for (let h = 0; h < 24; h++) {
    const val = hourly24[h] ?? 0;
    for (let q = 0; q < 4; q++) {
      slots.push(val);
    }
  }
  return slots;
}

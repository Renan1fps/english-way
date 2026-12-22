import type { WeeklySlot } from '../../scheduling';

export type { WeeklySlot } from '../../scheduling';

export type SlotsValidation =
  { ok: true } | { ok: false; code: 'INVALID_SLOT' | 'SLOTS_OVERLAP'; index: number };

export const START_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const MINUTES_PER_DAY = 1440;

const DAYS_PER_WEEK = 7;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_WEEK = DAYS_PER_WEEK * MINUTES_PER_DAY;

/**
 * Whether two weekly slots share any minute. Slots that only touch do not overlap, and one that
 * runs past midnight reaches into the next day (Sunday into Monday).
 */
export function slotsOverlap(a: WeeklySlot, b: WeeklySlot): boolean {
  const aStart = minuteOfWeek(a);
  const bStart = minuteOfWeek(b);
  return [-MINUTES_PER_WEEK, 0, MINUTES_PER_WEEK].some(
    (shift) => aStart < bStart + shift + b.durationMin && bStart + shift < aStart + a.durationMin,
  );
}

/** Each slot is well formed and no two of them overlap. */
export function validateSlots(slots: WeeklySlot[]): SlotsValidation {
  const malformed = slots.findIndex((slot) => !isWellFormed(slot));
  if (malformed >= 0) return { ok: false, code: 'INVALID_SLOT', index: malformed };
  const clashing = slots.findIndex((slot, index) =>
    slots.slice(0, index).some((earlier) => slotsOverlap(earlier, slot)),
  );
  if (clashing >= 0) return { ok: false, code: 'SLOTS_OVERLAP', index: clashing };
  return { ok: true };
}

function isWellFormed({ weekday, start, durationMin }: WeeklySlot): boolean {
  const isWeekday = Number.isInteger(weekday) && weekday >= 1 && weekday <= DAYS_PER_WEEK;
  const isDuration =
    Number.isInteger(durationMin) && durationMin > 0 && durationMin <= MINUTES_PER_DAY;
  return isWeekday && isDuration && START_TIME_PATTERN.test(start);
}

function minuteOfWeek({ weekday, start }: WeeklySlot): number {
  const [hours, minutes] = start.split(':').map(Number);
  return (weekday - 1) * MINUTES_PER_DAY + hours! * MINUTES_PER_HOUR + minutes!;
}

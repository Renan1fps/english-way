/** Calendar dates are 'YYYY-MM-DD' strings, so they compare as text. */
import { DateTime } from 'luxon';

/** A null `until` means open-ended. Both ends are inclusive. */
export type Period = { from: string; until: string | null };

export function periodsIntersect(a: Period, b: Period): boolean {
  return (b.until === null || a.from <= b.until) && (a.until === null || b.from <= a.until);
}

export function localDateOf(instant: Date, timezone: string): string {
  const date = DateTime.fromJSDate(instant, { zone: timezone }).toISODate();
  if (date === null) throw new RangeError(`Invalid instant or timezone: ${timezone}`);
  return date;
}

type PackExpiryInput = { purchasedOn: string; expiryDays: number | null; timezone: string };

/**
 * A pack is usable through the whole of day `purchasedOn + expiryDays` in the teacher's timezone,
 * so it expires at the following midnight there. Null means it never expires.
 */
export function packExpiresAt({ purchasedOn, expiryDays, timezone }: PackExpiryInput): Date | null {
  if (expiryDays === null) return null;
  const lastDay = DateTime.fromISO(purchasedOn, { zone: timezone });
  if (!lastDay.isValid) throw new RangeError(`Invalid date or timezone: ${purchasedOn}`);
  return lastDay
    .plus({ days: expiryDays + 1 })
    .startOf('day')
    .toJSDate();
}

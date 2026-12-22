import type { DateRange, Interval } from './recurrence';
import { calendarDay, listDays, localDayOf, toInstant, toIsoDate, zoneOf } from './wall-clock';

/** From the first midnight of the range to the one after its last day, in the timezone. */
export function instantsOf({ from, until }: DateRange, timezone: string): Interval {
  const zone = zoneOf(timezone);
  return {
    startsAt: toInstant(calendarDay(from), '00:00', zone),
    endsAt: toInstant(calendarDay(until), '24:00', zone),
  };
}

/** Calendar days in the range, both ends included; zero when it ends before it starts. */
export function countDays({ from, until }: DateRange): number {
  return listDays(calendarDay(from), calendarDay(until)).length;
}

export function localDateIn(instant: Date, timezone: string): string {
  return toIsoDate(localDayOf(instant, zoneOf(timezone)));
}

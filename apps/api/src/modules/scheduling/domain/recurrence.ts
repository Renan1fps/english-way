import type { DateTime, IANAZone } from 'luxon';
import {
  MINUTE_MS,
  calendarDay,
  listDays,
  localDayOf,
  toInstant,
  toIsoDate,
  zoneOf,
} from './wall-clock';

/** ISO weekday: 1 is Monday, 7 is Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface WeeklySlot {
  weekday: Weekday;
  start: string; // HH:mm, wall clock
  durationMin: number;
}

/** Calendar dates as 'YYYY-MM-DD', both inclusive. */
export interface DateRange {
  from: string;
  until: string;
}

export interface Interval {
  startsAt: Date;
  endsAt: Date;
}

export interface Occurrence extends Interval {
  localDate: string;
}

export interface AvailabilityWindow {
  weekday: Weekday;
  startTime: string; // HH:mm, wall clock
  endTime: string; // HH:mm, or '24:00' for the end of the day
}

export interface ExpandSlotsArgs {
  slots: WeeklySlot[];
  timezone: string; // IANA
  rangeStart: Date; // inclusive
  rangeEnd: Date; // exclusive
  startsOn: string; // contract start, inclusive
  endsOn: string | null; // contract end, inclusive
  pauses: DateRange[];
}

const OPEN_ENDED = '9999-12-31';

/**
 * Lessons that start inside `[rangeStart, rangeEnd)`, sorted, at most one per start instant.
 * Contract dates and pauses are compared with the slot's date in the teacher's timezone.
 * See `toInstant` for how DST changes are resolved.
 */
export function expandSlots(args: ExpandSlotsArgs): Occurrence[] {
  const zone = zoneOf(args.timezone);
  const contract = [{ from: args.startsOn, until: args.endsOn ?? OPEN_ENDED }];
  const occurrences = daysAround(args.rangeStart, args.rangeEnd, zone)
    .filter((day) => isDateInRanges(toIsoDate(day), contract))
    .filter((day) => !isDateInRanges(toIsoDate(day), args.pauses))
    .flatMap((day) => occurrencesOn(day, args.slots, zone))
    .filter(({ startsAt }) => startsAt >= args.rangeStart && startsAt < args.rangeEnd);
  return sortUniqueByStart(occurrences);
}

/**
 * Availability windows that overlap `[rangeStart, rangeEnd)`, sorted. A window is returned whole,
 * not clipped to the range, so one already in progress at `rangeStart` is kept.
 */
export function expandAvailability(
  windows: AvailabilityWindow[],
  timezone: string,
  rangeStart: Date,
  rangeEnd: Date,
): Interval[] {
  const zone = zoneOf(timezone);
  const range = { startsAt: rangeStart, endsAt: rangeEnd };
  const intervals = daysAround(rangeStart, rangeEnd, zone)
    .flatMap((day) => intervalsOn(day, windows, zone))
    // A window entirely inside the hour skipped by DST has no length left.
    .filter((interval) => interval.startsAt < interval.endsAt)
    .filter((interval) => intervalsOverlap(interval, range));
  return sortUniqueByStart(intervals);
}

/** Intervals that only touch do not overlap. */
export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

export function isDateInRanges(localDate: string, ranges: DateRange[]): boolean {
  return ranges.some(({ from, until }) => from <= localDate && localDate <= until);
}

/** Days of the period covered by at least one pause. */
export function countPausedDays(period: DateRange, pauses: DateRange[]): number {
  const days = listDays(calendarDay(period.from), calendarDay(period.until));
  return days.filter((day) => isDateInRanges(toIsoDate(day), pauses)).length;
}

/** Local days of the range, padded by one for times that a DST change moves across midnight. */
function daysAround(rangeStart: Date, rangeEnd: Date, zone: IANAZone): DateTime[] {
  const first = localDayOf(rangeStart, zone).minus({ days: 1 });
  return listDays(first, localDayOf(rangeEnd, zone).plus({ days: 1 }));
}

function occurrencesOn(day: DateTime, slots: WeeklySlot[], zone: IANAZone): Occurrence[] {
  const localDate = toIsoDate(day);
  return slots
    .filter((slot) => slot.weekday === day.weekday)
    .map((slot) => {
      const startsAt = toInstant(day, slot.start, zone);
      const endsAt = new Date(startsAt.getTime() + slot.durationMin * MINUTE_MS);
      return { startsAt, endsAt, localDate };
    });
}

function intervalsOn(day: DateTime, windows: AvailabilityWindow[], zone: IANAZone): Interval[] {
  return windows
    .filter((window) => window.weekday === day.weekday)
    .map((window) => ({
      startsAt: toInstant(day, window.startTime, zone),
      endsAt: toInstant(day, window.endTime, zone),
    }));
}

/** When two items share a start, the longest one is kept. */
function sortUniqueByStart<T extends Interval>(items: T[]): T[] {
  const sorted = [...items].sort(
    (a, b) =>
      a.startsAt.getTime() - b.startsAt.getTime() || b.endsAt.getTime() - a.endsAt.getTime(),
  );
  return sorted.filter(
    (item, index) => item.startsAt.getTime() !== sorted[index - 1]?.startsAt.getTime(),
  );
}

/**
 * Calendar days and wall-clock times are carried as UTC DateTimes: UTC has no DST, so calendar
 * arithmetic on them is exact. Only `toInstant` turns them into real instants of a timezone.
 */
import { DateTime, IANAZone } from 'luxon';

const ISO_DATE_FORMAT = 'yyyy-MM-dd';
export const MINUTE_MS = 60_000;

export function zoneOf(timezone: string): IANAZone {
  const zone = IANAZone.create(timezone);
  if (!zone.isValid) throw new RangeError(`Unknown IANA timezone: ${timezone}`);
  return zone;
}

export function calendarDay(isoDate: string): DateTime {
  return DateTime.fromISO(isoDate, { zone: 'utc' });
}

export function toIsoDate(day: DateTime): string {
  return day.toFormat(ISO_DATE_FORMAT);
}

export function localDayOf(instant: Date, zone: IANAZone): DateTime {
  const local = DateTime.fromJSDate(instant, { zone });
  return local.setZone('utc', { keepLocalTime: true }).startOf('day');
}

/** Both ends are inclusive; empty when `last` is before `first`. */
export function listDays(first: DateTime, last: DateTime): DateTime[] {
  const length = last.diff(first, 'days').days + 1;
  return Array.from({ length }, (_, index) => first.plus({ days: index }));
}

/**
 * The instant at which `time` ('HH:mm', up to '24:00') happens on `day` in the zone.
 * DST: a time skipped by spring forward shifts to the next valid instant, and a time repeated by
 * fall back uses the earlier offset, which is its first occurrence.
 */
export function toInstant(day: DateTime, time: string, zone: IANAZone): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const wallClock = day.plus({ hours, minutes });
  const local = wallClock.setZone(zone, { keepLocalTime: true });
  const isSkipped = local.toMillis() + local.offset * MINUTE_MS !== wallClock.toMillis();
  if (isSkipped) return endOfGap(local);
  return new Date(Math.min(...local.getPossibleOffsets().map((option) => option.toMillis())));
}

/** Luxon moves a skipped time forward by the length of the gap, so walk back to where it ends. */
function endOfGap(shifted: DateTime): Date {
  let instant = shifted.toMillis();
  while (shifted.zone.offset(instant - MINUTE_MS) === shifted.offset) instant -= MINUTE_MS;
  return new Date(instant);
}

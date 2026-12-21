import { DateTime } from 'luxon';

/**
 * Calendar month (`YYYY-MM`) of an instant in an IANA zone. The monthly make-up allowance is
 * counted by this key, using the teacher's timezone and the lesson date.
 */
export function monthKey(date: Date, tz: string): string {
  const isoDate = DateTime.fromJSDate(date, { zone: tz }).toISODate();
  if (isoDate === null) throw new RangeError(`Invalid date or time zone: ${tz}`);
  return isoDate.slice(0, 'YYYY-MM'.length);
}

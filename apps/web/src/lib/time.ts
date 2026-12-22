// Calendar arithmetic in the teacher's timezone. A day is 'YYYY-MM-DD' and a time is 'HH:mm'.
import { DateTime } from 'luxon';

const LOCALE = 'pt-BR';
const DAY_FORMAT = 'yyyy-MM-dd';
const DAYS_PER_WEEK = 7;
const END_OF_DAY = '23:59';

const dayAt = (day: string) => DateTime.fromISO(day, { zone: 'utc', locale: LOCALE });

export function today(timeZone: string, now: Date = new Date()): string {
  return DateTime.fromJSDate(now, { zone: timeZone }).toFormat(DAY_FORMAT);
}

export function dayOf(instant: string, timeZone: string): string {
  return DateTime.fromISO(instant, { zone: timeZone }).toFormat(DAY_FORMAT);
}

export function timeOf(instant: string, timeZone: string): string {
  return DateTime.fromISO(instant, { zone: timeZone }).toFormat('HH:mm');
}

/** The instant a wall clock reading stands for in the teacher's timezone. */
export function toInstant(day: string, time: string, timeZone: string): string {
  return DateTime.fromISO(`${day}T${time}`, { zone: timeZone }).toUTC().toISO()!;
}

export function endOfDay(day: string, timeZone: string): string {
  return toInstant(day, END_OF_DAY, timeZone);
}

export function addDays(day: string, days: number): string {
  return dayAt(day).plus({ days }).toFormat(DAY_FORMAT);
}

/** Monday of the week the day is in. */
export function weekStart(day: string): string {
  return dayAt(day).startOf('week').toFormat(DAY_FORMAT);
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: DAYS_PER_WEEK }, (_, offset) => addDays(monday, offset));
}

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayAt(value).isValid;
}

/** "seg., 12 de jan." */
export function dayLabel(day: string): string {
  return dayAt(day).toFormat("ccc, d 'de' LLL");
}

/** "segunda-feira, 12 de janeiro" */
export function longDayLabel(day: string): string {
  return dayAt(day).toFormat("cccc, d 'de' LLLL");
}

export function shortDate(day: string): string {
  return dayAt(day).toFormat('dd/MM/yyyy');
}

/** "11 a 17 de jan.", or "28 de dez. a 3 de jan." across months. */
export function periodLabel(from: string, to: string): string {
  const [start, end] = [dayAt(from), dayAt(to)];
  const first = start.hasSame(end, 'month') ? start.toFormat('d') : start.toFormat("d 'de' LLL");
  return `${first} a ${end.toFormat("d 'de' LLL")}`;
}

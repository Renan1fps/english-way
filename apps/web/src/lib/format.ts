const LOCALE = 'pt-BR';
const CENTS_PER_REAL = 100;
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

const brl = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'BRL' });

export function formatBRL(cents: number): string {
  return brl.format(cents / CENTS_PER_REAL);
}

// A calendar date such as a due date ('YYYY-MM-DD') is the same day in every timezone. It parses
// as midnight UTC, so converting it to a timezone west of UTC would show the day before.
export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    dateStyle: 'short',
    timeZone: CALENDAR_DATE.test(iso) ? 'UTC' : timeZone,
  }).format(new Date(iso));
}

export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(iso));
}

function partsOf(iso: string, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALE, { ...options, timeZone }).format(new Date(iso));
}

// "qui., 14 de jan."
export function formatDay(iso: string, timeZone: string): string {
  return partsOf(iso, timeZone, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatTime(iso: string, timeZone: string): string {
  return partsOf(iso, timeZone, { hour: '2-digit', minute: '2-digit' });
}

// The calendar day ('YYYY-MM-DD') of an instant in a timezone.
export function dayKey(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(new Date(iso));
}

export function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

// "janeiro de 2027", from 'YYYY-MM'.
export function formatMonth(month: string): string {
  return partsOf(`${month}-01T00:00:00Z`, 'UTC', { month: 'long', year: 'numeric' });
}

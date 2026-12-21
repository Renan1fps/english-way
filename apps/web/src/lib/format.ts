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

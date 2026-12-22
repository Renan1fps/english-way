import { DateTime } from 'luxon';

const LOCALE = 'pt-BR';
const CENTS_PER_REAL = 100;

const brl = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'BRL' });

export function formatBrl(cents: number): string {
  return brl.format(cents / CENTS_PER_REAL);
}

/** A calendar date (`YYYY-MM-DD`) as `dd/mm/aaaa`. */
export function formatDate(isoDate: string): string {
  return DateTime.fromISO(isoDate).toFormat('dd/MM/yyyy');
}

/** An instant as people say it, in the teacher's timezone: `segunda-feira, 18/01 às 10:00`. */
export function formatMoment(instant: Date, timezone: string): string {
  const moment = DateTime.fromJSDate(instant, { zone: timezone }).setLocale(LOCALE);
  return moment.toFormat("cccc, dd/MM 'às' HH:mm");
}

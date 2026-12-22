/** Which periods the jobs look at. Dates are local to the teacher, as in the calculator. */
import { DateTime } from 'luxon';
import { periodsDue } from './charge-calculator';
import type { MonthlyContract, YearMonth } from './charge-calculator';

const YEAR_MONTH_LENGTH = 'YYYY-MM'.length;

export function monthOf(localDate: string): YearMonth {
  return localDate.slice(0, YEAR_MONTH_LENGTH) as YearMonth;
}

export function previousMonth(localDate: string): YearMonth {
  const date = DateTime.fromISO(localDate, { zone: 'utc' }).minus({ months: 1 });
  return monthOf(date.toISODate()!);
}

/** From the first midnight of the month to the first of the next one, in the timezone. */
export function monthInstants(period: YearMonth, timezone: string): { from: Date; to: Date } {
  const start = DateTime.fromISO(`${period}-01`, { zone: timezone });
  if (!start.isValid) throw new RangeError(`Invalid month or timezone: ${period} ${timezone}`);
  return { from: start.toJSDate(), to: start.plus({ months: 1 }).startOf('day').toJSDate() };
}

type Today = {
  today: string;
  /** When the contract was entered in the application. */
  registeredOn: string;
};

/**
 * The monthly periods to charge. A contract may be registered with a start date long past: the
 * months that were over before the registration are not charged, or the student would get a pile
 * of overdue charges for what was settled outside the application. The month of the registration
 * is charged, and so is every later one, which catches up on missed runs.
 */
export function billablePeriods(
  contract: MonthlyContract,
  { today, registeredOn }: Today,
): YearMonth[] {
  const first = monthOf(registeredOn);
  return periodsDue(contract, today).filter((period) => period >= first);
}

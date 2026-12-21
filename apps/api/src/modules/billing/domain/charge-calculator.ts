/**
 * What to charge, and when. Every date here is a local calendar date ('YYYY-MM-DD') in the
 * teacher's timezone: callers convert instants before calling, so no zone appears in the rules.
 */
import { DateTime } from 'luxon';

export type YearMonth = `${number}-${string}`; // 'YYYY-MM'

export interface DateRange {
  from: string;
  until: string; // inclusive
}

export interface MonthlyContract {
  id: string;
  priceCents: number;
  billingDay: number; // 1 to 28, so it exists in every month
  startsOn: string;
  endsOn: string | null; // inclusive
  studentName: string;
}

export interface PackContract {
  id: string;
  priceCents: number;
  lessonsPerPack: number;
  studentName: string;
}

export interface PerLessonContract {
  id: string;
  priceCents: number;
  studentName: string;
}

export interface ChargeDraft {
  contractId: string;
  periodStart: string;
  periodEnd: string;
  dueOn: string;
  amountCents: number;
  description: string;
}

const DEFAULT_LEAD_DAYS = 5;
const OPEN_STATUSES: readonly string[] = ['pending', 'overdue'];

/**
 * The period is the calendar month clamped to the contract dates. There is no proration: any
 * contract day left unpaused charges the full price, and a fully paused period is not charged.
 * Charged in advance, on the billing day, or on `startsOn` when the contract starts after it.
 */
export function draftMonthlyCharge(
  contract: MonthlyContract,
  period: YearMonth,
  pauses: DateRange[],
): ChargeDraft | null {
  const { from, until } = contractPeriod(contract, period);
  if (from > until || isFullyPaused({ from, until }, pauses)) return null;
  return {
    contractId: contract.id,
    periodStart: from,
    periodEnd: until,
    dueOn: monthlyDueOn(contract, period),
    amountCents: integerCents(contract.priceCents),
    description: `Mensalidade ${monthLabel(period)} — ${contract.studentName}`,
  };
}

/** A pack is paid up front: its period and due date are the purchase date. */
export function draftPackCharge(contract: PackContract, purchasedOn: string): ChargeDraft {
  const noun = contract.lessonsPerPack === 1 ? 'aula' : 'aulas';
  return {
    contractId: contract.id,
    periodStart: purchasedOn,
    periodEnd: purchasedOn,
    dueOn: purchasedOn,
    amountCents: integerCents(contract.priceCents),
    description: `Pacote de ${contract.lessonsPerPack} ${noun} — ${contract.studentName}`,
  };
}

/**
 * Billed in arrears: the lessons given in a month are due on the first day of the next one.
 * The caller passes only lessons that count as given; those dated outside the month are ignored.
 */
export function draftPerLessonCharge(
  contract: PerLessonContract,
  lessons: Array<{ id: string; localDate: string }>,
  period: YearMonth,
): ChargeDraft | null {
  const month = { from: startOfMonth(period), until: endOfMonth(period) };
  const given = lessons.filter(({ localDate }) => isDateInRanges(localDate, [month]));
  const count = new Set(given.map(({ id }) => id)).size;
  if (count === 0) return null;
  return {
    contractId: contract.id,
    periodStart: month.from,
    periodEnd: month.until,
    dueOn: startOfMonth(nextMonth(period)),
    amountCents: count * integerCents(contract.priceCents),
    description: `Aulas avulsas ${monthLabel(period)} (${count}) — ${contract.studentName}`,
  };
}

/**
 * Every period of the contract whose charge should exist by `today`, oldest first, so a missed
 * run is caught up. A charge is generated `leadDays` before it is due, but never before
 * `startsOn`, and no period begins after `endsOn`. Paused months are listed here and dropped by
 * `draftMonthlyCharge`.
 */
export function periodsDue(
  contract: MonthlyContract,
  today: string,
  leadDays: number = DEFAULT_LEAD_DAYS,
): YearMonth[] {
  const periods: YearMonth[] = [];
  if (today < contract.startsOn) return periods;
  let period = monthOf(contract.startsOn);
  while (isChargeExpected(contract, period, addDays(today, leadDays))) {
    periods.push(period);
    period = nextMonth(period);
  }
  return periods;
}

/** An unpaid charge is overdue once more than `graceDays` days have passed since `dueOn`. */
export function isOverdue(
  charge: { dueOn: string; status: string },
  today: string,
  graceDays: number,
): boolean {
  return OPEN_STATUSES.includes(charge.status) && addDays(charge.dueOn, graceDays) < today;
}

/** `dueLimit` is the latest due date whose charge must already exist. */
function isChargeExpected(contract: MonthlyContract, period: YearMonth, dueLimit: string): boolean {
  const { from, until } = contractPeriod(contract, period);
  return from <= until && monthlyDueOn(contract, period) <= dueLimit;
}

/** Empty (`from > until`) when the month falls outside the contract dates. */
function contractPeriod({ startsOn, endsOn }: MonthlyContract, period: YearMonth): DateRange {
  const monthStart = startOfMonth(period);
  const monthEnd = endOfMonth(period);
  return {
    from: startsOn > monthStart ? startsOn : monthStart,
    until: endsOn !== null && endsOn < monthEnd ? endsOn : monthEnd,
  };
}

function monthlyDueOn({ billingDay, startsOn }: MonthlyContract, period: YearMonth): string {
  const billingDate = addDays(startOfMonth(period), billingDay - 1);
  return billingDate > startsOn ? billingDate : startsOn;
}

function isFullyPaused({ from, until }: DateRange, pauses: DateRange[]): boolean {
  for (let day = from; day <= until; day = addDays(day, 1)) {
    if (!isDateInRanges(day, pauses)) return false;
  }
  return true;
}

// TODO: import this from scheduling/index.ts once the recurrence domain (task_12) is integrated.
function isDateInRanges(localDate: string, ranges: DateRange[]): boolean {
  return ranges.some(({ from, until }) => from <= localDate && localDate <= until);
}

function integerCents(amount: number): number {
  if (!Number.isInteger(amount)) throw new RangeError(`Amount is not integer cents: ${amount}`);
  return amount;
}

// UTC only as a neutral zone for calendar arithmetic: it has no DST gaps.
function parseDate(localDate: string): DateTime<true> {
  const date = DateTime.fromISO(localDate, { zone: 'utc' });
  if (!date.isValid) throw new RangeError(`Invalid local date: ${localDate}`);
  return date;
}

function addDays(localDate: string, days: number): string {
  return parseDate(localDate).plus({ days }).toISODate();
}

function monthOf(localDate: string): YearMonth {
  return localDate.slice(0, 'YYYY-MM'.length) as YearMonth;
}

function startOfMonth(period: YearMonth): string {
  return parseDate(`${period}-01`).toISODate();
}

function endOfMonth(period: YearMonth): string {
  return parseDate(startOfMonth(period)).endOf('month').toISODate();
}

function nextMonth(period: YearMonth): YearMonth {
  return monthOf(parseDate(startOfMonth(period)).plus({ months: 1 }).toISODate());
}

function monthLabel(period: YearMonth): string {
  return parseDate(startOfMonth(period)).toFormat('LLLL/yyyy', { locale: 'pt-BR' });
}

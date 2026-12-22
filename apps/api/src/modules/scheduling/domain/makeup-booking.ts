import { checkMakeupBooking } from '../../policies';
import type { MakeupEligibility } from '../../policies';
import type { Interval } from './recurrence';
import { MINUTE_MS } from './wall-clock';

export const SLOT_STEP_MIN = 30;

export type BookableCredit = {
  id: string;
  expiresAt: Date;
  durationMin: number;
  contractId: string | null;
  meetingUrl: string | null;
};

/** A start time a contract cannot use again, because one of its lessons has it. */
export type HeldStart = { contractId: string | null; startsAt: Date };

export type BookingContext = {
  now: Date;
  minNoticeHours: number;
  /** Unused credits, expired ones included, so that the refusal can say why. */
  credits: BookableCredit[];
  availability: Interval[];
  busy: Interval[];
  held: HeldStart[];
};

export type MakeupRefusal = Extract<MakeupEligibility, { ok: false }>['code'];

export type MakeupChoice =
  { ok: true; credit: BookableCredit } | { ok: false; code: MakeupRefusal };

export type OpenSlot = { startsAt: Date; durationMin: number };

/**
 * The credit a booking at `startsAt` uses: the soonest to expire whose lesson fits there, since
 * each credit keeps the duration and contract of the lesson it replaces. When none fits, the
 * refusal is that of the soonest still valid.
 */
export function pickMakeupCredit(startsAt: Date, context: BookingContext): MakeupChoice {
  const valid = context.credits
    .filter((credit) => credit.expiresAt > startsAt)
    .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());
  let refusal: MakeupChoice | undefined;
  for (const credit of valid) {
    const choice = checkCredit(credit, startsAt, context);
    if (choice.ok) return choice;
    refusal ??= choice;
  }
  const code = context.credits.length > 0 ? 'POLICY_MAKEUP_EXPIRED' : 'POLICY_MAKEUP_NONE';
  return refusal ?? { ok: false, code };
}

/** Start times in `[from, to)` that can be booked, every half hour from each window's start. */
export function findOpenSlots(context: BookingContext, { startsAt, endsAt }: Interval): OpenSlot[] {
  const step = SLOT_STEP_MIN * MINUTE_MS;
  const starts = context.availability.flatMap((window) => {
    const length = Math.ceil((window.endsAt.getTime() - window.startsAt.getTime()) / step);
    return Array.from({ length }, (_, index) => window.startsAt.getTime() + index * step);
  });
  return [...new Set(starts)]
    .sort((a, b) => a - b)
    .map((time) => new Date(time))
    .filter((start) => start >= startsAt && start < endsAt)
    .flatMap((start) => {
      const choice = pickMakeupCredit(start, context);
      return choice.ok ? [{ startsAt: start, durationMin: choice.credit.durationMin }] : [];
    });
}

function checkCredit(
  credit: BookableCredit,
  startsAt: Date,
  context: BookingContext,
): MakeupChoice {
  const { now, availability, busy, minNoticeHours } = context;
  const requested = { startsAt, durationMin: credit.durationMin };
  const result = checkMakeupBooking({
    ...{ now, requested, availability, minNoticeHours },
    openCredits: [credit],
    busy,
  });
  if (!result.ok) return { ok: false, code: result.code };
  const isHeld = context.held.some(
    (held) =>
      held.contractId !== null &&
      held.contractId === credit.contractId &&
      held.startsAt.getTime() === startsAt.getTime(),
  );
  return isHeld ? { ok: false, code: 'SLOT_UNAVAILABLE' } : { ok: true, credit };
}

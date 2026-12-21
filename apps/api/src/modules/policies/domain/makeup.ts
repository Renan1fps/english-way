import type { Policy } from './policy';

export type MakeupEligibility =
  | { ok: true; creditId: string }
  | {
      ok: false;
      code:
        | 'POLICY_MAKEUP_NONE'
        | 'POLICY_MAKEUP_EXPIRED'
        | 'SLOT_OUTSIDE_AVAILABILITY'
        | 'SLOT_UNAVAILABLE'
        | 'SLOT_IN_PAST'
        | 'SLOT_TOO_SOON';
    };

type Interval = { startsAt: Date; endsAt: Date };

type OpenCredit = { id: string; expiresAt: Date };

type MakeupBookingInput = {
  now: Date;
  requested: { startsAt: Date; durationMin: number };
  openCredits: OpenCredit[];
  availability: Interval[];
  busy: Interval[];
  minNoticeHours: number;
};

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;

/**
 * Checks run in this order and the first failure wins: credit, time, availability, conflicts.
 * The requested lesson must fit in a single window (adjacent windows are not merged) and may
 * touch a busy interval without overlapping it.
 */
export function checkMakeupBooking(args: MakeupBookingInput): MakeupEligibility {
  const { startsAt, durationMin } = args.requested;
  const credit = findSoonestValidCredit(args.openCredits, startsAt);
  if (!credit) {
    const hasCredits = args.openCredits.length > 0;
    return { ok: false, code: hasCredits ? 'POLICY_MAKEUP_EXPIRED' : 'POLICY_MAKEUP_NONE' };
  }
  const noticeMs = startsAt.getTime() - args.now.getTime();
  if (noticeMs <= 0) return { ok: false, code: 'SLOT_IN_PAST' };
  if (noticeMs < args.minNoticeHours * MS_PER_HOUR) return { ok: false, code: 'SLOT_TOO_SOON' };
  const slot = { startsAt, endsAt: new Date(startsAt.getTime() + durationMin * MS_PER_MINUTE) };
  if (!args.availability.some((window) => contains(window, slot))) {
    return { ok: false, code: 'SLOT_OUTSIDE_AVAILABILITY' };
  }
  if (args.busy.some((interval) => overlaps(interval, slot))) {
    return { ok: false, code: 'SLOT_UNAVAILABLE' };
  }
  return { ok: true, creditId: credit.id };
}

/** A credit must outlive the slot start: at `expiresAt` itself it is already expired. */
function findSoonestValidCredit(credits: OpenCredit[], startsAt: Date): OpenCredit | undefined {
  return credits
    .filter((credit) => credit.expiresAt > startsAt)
    .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime())[0];
}

function contains(window: Interval, slot: Interval): boolean {
  return window.startsAt <= slot.startsAt && slot.endsAt <= window.endsAt;
}

function overlaps(interval: Interval, slot: Interval): boolean {
  return interval.startsAt < slot.endsAt && slot.startsAt < interval.endsAt;
}

export function defaultPolicy(): Policy {
  return {
    cancellationNoticeHours: 24,
    lateCancelCountsAsGiven: true,
    makeupsPerMonth: 1,
    makeupExpiryDays: 30,
    packCreditExpiryDays: 90,
  };
}

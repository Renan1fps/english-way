import type { SubscriptionStatus } from './status';

const DAY_MS = 24 * 60 * 60 * 1000;

export type ExpiringAccess = {
  status: SubscriptionStatus;
  trialEndsAt: Date;
  /** Null for a teacher who never subscribed. */
  subscription: {
    status: SubscriptionStatus;
    currentPeriodEnd: Date | null;
    canceledAt: Date | null;
  } | null;
};

export type ExpiryRules = { at: Date; graceDays: number };

/**
 * The status a teacher moves to because time passed, or null to stay. The grace period starts when
 * what they had ends: the trial, or the paid period when that is later. A subscription canceled
 * by choice has no grace: it ends with what was paid.
 */
export function statusAfterExpiry(
  { status, trialEndsAt, subscription }: ExpiringAccess,
  { at, graceDays }: ExpiryRules,
): 'past_due' | 'canceled' | null {
  if (status === 'canceled') return null;
  if (subscription?.status === 'active') {
    const periodEnd = subscription.currentPeriodEnd?.getTime() ?? 0;
    return subscription.canceledAt && periodEnd < at.getTime() ? 'canceled' : null;
  }
  if (status === 'active') return null;
  const periodEnd = subscription?.currentPeriodEnd?.getTime() ?? 0;
  const endedAt = Math.max(trialEndsAt.getTime(), periodEnd);
  if (endedAt >= at.getTime()) return null;
  if (endedAt + graceDays * DAY_MS < at.getTime()) return 'canceled';
  return status === 'trialing' ? 'past_due' : null;
}

/** Days of trial still ahead, a started day counting as one. */
export function daysLeftInTrial(status: SubscriptionStatus, trialEndsAt: Date, now: Date): number {
  if (status !== 'trialing') return 0;
  return Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / DAY_MS));
}

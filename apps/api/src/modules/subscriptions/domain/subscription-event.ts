import type { SubscriptionStatus } from './status';

export const SUBSCRIPTION_EVENT_TYPES = [
  'activated',
  'payment_failed',
  'canceled',
  /** Canceled for the end of the paid period: access stays until then. */
  'cancel_scheduled',
] as const;

/** What the platform's provider account tells us. A renewal is another `activated`. */
export type SubscriptionChange = {
  type: (typeof SUBSCRIPTION_EVENT_TYPES)[number];
  planId: string;
  gatewaySubscriptionId: string;
  /** When the provider created the subscription: what tells a replacement from a stale one. */
  subscriptionStartedAt: Date;
  currentPeriodEnd: Date | null;
  occurredAt: Date;
};

export type SubscriptionState = {
  plan: string;
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  gatewaySubscriptionId: string | null;
  gatewaySubscriptionStartedAt: Date | null;
  canceledAt: Date | null;
  lastEventAt: Date | null;
};

export type EventOutcome =
  /** `replaced` is the subscription that must stop charging. */
  | { kind: 'apply'; state: SubscriptionState; replaced: string | null }
  /** The event shows a subscription older than the live one: it must stop charging. */
  | { kind: 'cancel_stray' }
  | { kind: 'ignore' };

const IGNORE: EventOutcome = { kind: 'ignore' };

export function applySubscriptionEvent(
  current: SubscriptionState | null,
  event: SubscriptionChange,
): EventOutcome {
  if (!current) return firstEvent(event);
  if (current.gatewaySubscriptionId !== event.gatewaySubscriptionId) {
    return fromAnotherSubscription(current, event);
  }
  return fromSameSubscription(current, event);
}

function apply(state: SubscriptionState, replaced: string | null = null): EventOutcome {
  return { kind: 'apply', state, replaced };
}

// A cancellation is kept even before its activation, so that the latter is refused or bounded.
function firstEvent(event: SubscriptionChange): EventOutcome {
  if (event.type === 'payment_failed') return IGNORE;
  if (event.type === 'activated') return apply(activated(event));
  const scheduled = { ...activated(event), canceledAt: event.occurredAt };
  return apply(event.type === 'canceled' ? { ...scheduled, status: 'canceled' } : scheduled);
}

// Only an activation can take over. Events of different subscriptions are ordered by when each
// subscription began, as their own times say nothing about which one the teacher chose last.
function fromAnotherSubscription(
  current: SubscriptionState,
  event: SubscriptionChange,
): EventOutcome {
  if (event.type !== 'activated') return IGNORE;
  const liveSince = current.gatewaySubscriptionStartedAt;
  if (liveSince && event.subscriptionStartedAt < liveSince) return { kind: 'cancel_stray' };
  return apply(activated(event), current.gatewaySubscriptionId);
}

function fromSameSubscription(current: SubscriptionState, event: SubscriptionChange): EventOutcome {
  if (current.lastEventAt && event.occurredAt < current.lastEventAt) return IGNORE;
  if (event.type === 'activated') return apply(activated(event));
  if (current.status === 'canceled') return IGNORE;
  const next = { ...current, lastEventAt: event.occurredAt };
  if (event.type === 'cancel_scheduled') {
    return apply({ ...next, canceledAt: current.canceledAt ?? event.occurredAt });
  }
  if (event.type === 'payment_failed') {
    const currentPeriodEnd = event.currentPeriodEnd ?? current.currentPeriodEnd ?? event.occurredAt;
    return apply({ ...next, status: 'past_due', currentPeriodEnd });
  }
  // The teacher already asked to cancel, and keeps what was paid until the period ends.
  if (current.canceledAt) return IGNORE;
  return apply({ ...next, status: 'canceled', canceledAt: event.occurredAt });
}

function activated(event: SubscriptionChange): SubscriptionState {
  const { planId, currentPeriodEnd, gatewaySubscriptionId, occurredAt } = event;
  return {
    plan: planId,
    status: 'active',
    currentPeriodEnd,
    gatewaySubscriptionId,
    gatewaySubscriptionStartedAt: event.subscriptionStartedAt,
    canceledAt: null,
    lastEventAt: occurredAt,
  };
}

import type { SubscriptionStatus } from './status';

export const SUBSCRIPTION_EVENT_TYPES = ['activated', 'payment_failed', 'canceled'] as const;

/** What the platform's provider account tells us. A renewal is another `activated`. */
export type SubscriptionChange = {
  type: (typeof SUBSCRIPTION_EVENT_TYPES)[number];
  planId: string;
  gatewaySubscriptionId: string;
  currentPeriodEnd: Date | null;
  occurredAt: Date;
};

export type SubscriptionState = {
  plan: string;
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  gatewaySubscriptionId: string | null;
  canceledAt: Date | null;
  lastEventAt: Date | null;
};

/**
 * The subscription after an event, or null when the event changes nothing: it is older than what
 * was applied, or it is about a subscription that is not the teacher's live one.
 */
export function applySubscriptionEvent(
  current: SubscriptionState | null,
  event: SubscriptionChange,
): SubscriptionState | null {
  if (current?.lastEventAt && event.occurredAt < current.lastEventAt) return null;
  if (event.type === 'activated') return activated(event);
  // Kept, so that the older activation still on its way is refused.
  if (!current && event.type === 'canceled') return canceledBeforeActivation(event);
  if (current?.gatewaySubscriptionId !== event.gatewaySubscriptionId) return null;
  if (current.status === 'canceled') return null;
  const next = { ...current, lastEventAt: event.occurredAt };
  if (event.type === 'canceled') {
    return { ...next, status: 'canceled', canceledAt: event.occurredAt };
  }
  const currentPeriodEnd = event.currentPeriodEnd ?? current.currentPeriodEnd ?? event.occurredAt;
  return { ...next, status: 'past_due', currentPeriodEnd };
}

function canceledBeforeActivation(event: SubscriptionChange): SubscriptionState {
  return { ...activated(event), status: 'canceled', canceledAt: event.occurredAt };
}

function activated(event: SubscriptionChange): SubscriptionState {
  const { planId, currentPeriodEnd, gatewaySubscriptionId, occurredAt } = event;
  return {
    plan: planId,
    status: 'active',
    currentPeriodEnd,
    gatewaySubscriptionId,
    canceledAt: null,
    lastEventAt: occurredAt,
  };
}

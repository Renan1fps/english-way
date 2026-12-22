import type { SubscriptionEvent } from './subscription-billing.port';

/** A subscription event as `payment_events.payload` keeps it. */
export type StoredSubscriptionEvent = Omit<
  SubscriptionEvent,
  'externalEventId' | 'subscriptionStartedAt' | 'currentPeriodEnd' | 'occurredAt'
> & { subscriptionStartedAt: string; currentPeriodEnd: string | null; occurredAt: string };

export function toStoredEvent(event: SubscriptionEvent): StoredSubscriptionEvent {
  const { teacherId, type, planId, gatewaySubscriptionId } = event;
  return {
    teacherId,
    type,
    planId,
    gatewaySubscriptionId,
    subscriptionStartedAt: event.subscriptionStartedAt.toISOString(),
    currentPeriodEnd: event.currentPeriodEnd?.toISOString() ?? null,
    occurredAt: event.occurredAt.toISOString(),
  };
}

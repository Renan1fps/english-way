import { DateTime } from 'luxon';
import type { SubscriptionEvent } from '../subscription-billing.port';
import { readExternalId } from './external-id';

/** The payloads of https://docs.abacatepay.com/pages/webhooks/events/subscriptions, in part. */
type Payload = {
  id?: unknown;
  event?: unknown;
  data?: {
    subscription?: {
      id?: unknown;
      createdAt?: string;
      updatedAt?: string;
      canceledAt?: string | null;
      cancelPolicy?: string | null;
      cancelledDueTo?: string | null;
    };
    checkout?: { externalId?: unknown };
    payment?: { updatedAt?: string };
  };
};

type Data = NonNullable<Payload['data']>;
type Subscription = NonNullable<Data['subscription']>;
type Change = Pick<SubscriptionEvent, 'type' | 'occurredAt' | 'currentPeriodEnd'>;

const PAID_EVENTS = [
  'subscription.completed',
  'subscription.renewed',
  'subscription.trial_started',
];
const RETRIES_EXHAUSTED = 'max_payment_retries_exceeded';
const AT_PERIOD_END = 'NEXT_CYCLE';

function isValidDate(value: Date): boolean {
  return !Number.isNaN(value.getTime());
}

/** The webhook carries no period end: the next charge is a month after this one. */
function monthAfter(instant: Date): Date {
  return DateTime.fromJSDate(instant, { zone: 'utc' }).plus({ months: 1 }).toJSDate();
}

function cancellation(subscription: Subscription): Change {
  const occurredAt = new Date(subscription.canceledAt ?? subscription.updatedAt ?? '');
  const lost = { occurredAt, currentPeriodEnd: null };
  // The provider gave up charging. Ours is the grace period that follows, so not canceled yet.
  if (subscription.cancelledDueTo === RETRIES_EXHAUSTED) return { ...lost, type: 'payment_failed' };
  const atPeriodEnd = subscription.cancelPolicy === AT_PERIOD_END;
  return { ...lost, type: atPeriodEnd ? 'cancel_scheduled' : 'canceled' };
}

function changeOf(event: unknown, data: Data): Change | null {
  const { subscription = {}, payment } = data;
  if (event === 'subscription.cancelled') return cancellation(subscription);
  const occurredAt = new Date(payment?.updatedAt ?? subscription.updatedAt ?? '');
  if (event === 'subscription.payment_failed') {
    return { type: 'payment_failed', occurredAt, currentPeriodEnd: null };
  }
  if (!PAID_EVENTS.includes(String(event))) return null;
  const currentPeriodEnd = isValidDate(occurredAt) ? monthAfter(occurredAt) : null;
  return { type: 'activated', occurredAt, currentPeriodEnd };
}

/** Null for what changes no subscription of ours: other events, and checkouts made elsewhere. */
export function toSubscriptionEvent({ id, event, data }: Payload): SubscriptionEvent | null {
  const reference = readExternalId(data?.checkout?.externalId);
  const gatewaySubscriptionId = data?.subscription?.id;
  if (!data || !reference || typeof gatewaySubscriptionId !== 'string') return null;
  if (typeof id !== 'string') return null;
  const change = changeOf(event, data);
  const subscriptionStartedAt = new Date(data.subscription?.createdAt ?? '');
  if (!change || !isValidDate(change.occurredAt) || !isValidDate(subscriptionStartedAt)) {
    return null;
  }
  const ids = { externalEventId: id, gatewaySubscriptionId, ...reference };
  return { ...ids, ...change, subscriptionStartedAt };
}

import {
  SECRET_HEADER,
  SIGNATURE_HEADER,
  signBody,
} from '../../src/modules/subscriptions/abacatepay/webhook-signature';

export const WEBHOOK_SECRET = 's'.repeat(32);

export type AbacatePayEvent = {
  id?: string;
  event?: string;
  externalId?: string;
  subscriptionId?: string;
  startedAt?: string;
  paidAt?: string;
  subscription?: Record<string, unknown>;
};

/** The documented card payload of a subscription event, with what a test varies. */
export function abacatePayBody({
  id = 'log_1',
  event = 'subscription.completed',
  externalId,
  subscriptionId = 'subs_1',
  startedAt = '2027-01-15T11:00:00.000Z',
  paidAt = '2027-01-15T11:00:04.512Z',
  subscription = {},
}: AbacatePayEvent) {
  return {
    id,
    event,
    apiVersion: 2,
    devMode: true,
    data: {
      subscription: {
        id: subscriptionId,
        amount: 4990,
        currency: 'BRL',
        method: 'CARD',
        status: 'ACTIVE',
        frequency: 'MONTHLY',
        createdAt: startedAt,
        updatedAt: paidAt,
        canceledAt: null,
        cancelPolicy: null,
        cancelledDueTo: null,
        ...subscription,
      },
      customer: { id: 'cust_1', name: 'Marina', email: 'm@exemplo.com', taxId: '529.***.247-**' },
      checkout: { id: 'bill_1', externalId, frequency: 'SUBSCRIPTION', status: 'PAID' },
      payment: { id: 'card_1', amount: 4990, status: 'APPROVED', updatedAt: paidAt },
    },
  };
}

/** A delivery as AbacatePay sends it: both proofs in the headers. */
export function abacatePayDelivery(body: object, secret = WEBHOOK_SECRET) {
  const rawBody = Buffer.from(JSON.stringify(body));
  const headers = {
    'content-type': 'application/json',
    [SECRET_HEADER]: secret,
    [SIGNATURE_HEADER]: signBody(rawBody),
  };
  return { headers, rawBody };
}

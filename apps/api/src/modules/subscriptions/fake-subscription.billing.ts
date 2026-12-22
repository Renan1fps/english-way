import { Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { AppConfig } from '../../common/config';
import { FAKE_PROVIDER } from '../billing';
import { SUBSCRIPTION_EVENT_TYPES } from './domain/subscription-event';
import { SubscriptionBilling } from './subscription-billing.port';
import type { CheckoutInput, SubscriptionEvent } from './subscription-billing.port';

export const FAKE_PLATFORM_SIGNATURE_HEADER = 'x-fake-signature';

const RANDOM_SECRET_BYTES = 32;

/** Stands in for the provider in development and tests. Moves no money. */
@Injectable()
export class FakeSubscriptionBilling extends SubscriptionBilling {
  readonly name = FAKE_PROVIDER;
  private readonly secret: string;

  constructor(private readonly config: AppConfig) {
    super();
    // Without a configured secret nothing outside this process can forge a webhook.
    const configured = config.fakePlatformGatewaySecret;
    this.secret = configured ?? randomBytes(RANDOM_SECRET_BYTES).toString('hex');
  }

  async createCheckout({ teacherId, plan }: CheckoutInput): Promise<{ checkoutUrl: string }> {
    const query = new URLSearchParams({ plan: plan.id });
    return { checkoutUrl: `${this.config.appUrl}/dev/fake-subscribe/${teacherId}?${query}` };
  }

  // Nothing recurs at the fake provider.
  async cancelSubscription(): Promise<void> {}

  signWebhook(event: SubscriptionEvent): { headers: Record<string, string>; rawBody: Buffer } {
    const rawBody = Buffer.from(JSON.stringify(event));
    const headers = {
      'content-type': 'application/json',
      [FAKE_PLATFORM_SIGNATURE_HEADER]: this.sign(rawBody).toString('hex'),
    };
    return { headers, rawBody };
  }

  parseWebhook(headers: Record<string, string>, rawBody: Buffer): SubscriptionEvent {
    const received = Buffer.from(headers[FAKE_PLATFORM_SIGNATURE_HEADER] ?? '', 'hex');
    const expected = this.sign(rawBody);
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      throw new Error('Invalid webhook signature');
    }
    return toEvent(JSON.parse(rawBody.toString('utf8')));
  }

  private sign(rawBody: Buffer): Buffer {
    return createHmac('sha256', this.secret).update(rawBody).digest();
  }
}

function toEvent(body: Record<string, unknown>): SubscriptionEvent {
  const event = {
    ...(body as SubscriptionEvent),
    currentPeriodEnd: body.currentPeriodEnd ? new Date(String(body.currentPeriodEnd)) : null,
    subscriptionStartedAt: new Date(String(body.subscriptionStartedAt ?? body.occurredAt)),
    occurredAt: new Date(String(body.occurredAt)),
  };
  const ids = [event.externalEventId, event.gatewaySubscriptionId, event.planId];
  const isValid =
    ids.every((id) => typeof id === 'string' && id !== '') &&
    isUUID(event.teacherId) &&
    SUBSCRIPTION_EVENT_TYPES.includes(event.type) &&
    !Number.isNaN(event.occurredAt.getTime()) &&
    !Number.isNaN(event.subscriptionStartedAt.getTime()) &&
    !Number.isNaN(event.currentPeriodEnd?.getTime() ?? 0);
  if (!isValid) throw new Error('Invalid webhook body');
  return event;
}

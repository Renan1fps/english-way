import type { SubscriptionPlan } from '../../common/config';
import type { SubscriptionChange } from './domain/subscription-event';

export type CheckoutInput = {
  /** Our id, sent as external reference and echoed by every event. */
  teacherId: string;
  email: string;
  plan: SubscriptionPlan;
};

export type SubscriptionEvent = SubscriptionChange & { externalEventId: string; teacherId: string };

/**
 * TeacherHub's own account at a payment provider, where teachers pay their subscription. It is not
 * the teachers' accounts behind `PaymentGateway`, and it has its own webhook secret (ADR-006).
 */
export abstract class SubscriptionBilling {
  abstract readonly name: string;
  abstract createCheckout(input: CheckoutInput): Promise<{ checkoutUrl: string }>;
  /** Stops future charges. Succeeds when it is already canceled. */
  abstract cancelSubscription(gatewaySubscriptionId: string): Promise<void>;
  /** Throws on a bad signature. Header names are lower case. */
  abstract parseWebhook(headers: Record<string, string>, rawBody: Buffer): SubscriptionEvent;
}

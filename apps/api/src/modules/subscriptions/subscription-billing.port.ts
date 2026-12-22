import type { Plan } from '../teachers';
import type { SubscriptionChange } from './domain/subscription-event';

export type CheckoutInput = {
  /** Our id, sent as external reference and echoed by every event. */
  teacherId: string;
  email: string;
  plan: Plan;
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
  /**
   * Throws on a delivery that is not the provider's. Null for an authentic one that changes no
   * subscription. Header names are lower case.
   */
  abstract parseWebhook(headers: Record<string, string>, rawBody: Buffer): SubscriptionEvent | null;
}

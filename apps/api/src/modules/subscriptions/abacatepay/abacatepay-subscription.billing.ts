import { HttpStatus, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AbacatePaySettings } from '../../../common/config';
import { ProblemException } from '../../../common/errors';
import { SubscriptionBilling } from '../subscription-billing.port';
import type { CheckoutInput, SubscriptionEvent } from '../subscription-billing.port';
import { AbacatePayClient, AbacatePayError } from './abacatepay.client';
import type { Fetch } from './abacatepay.client';
import { toExternalId } from './external-id';
import { toSubscriptionEvent } from './webhook-event';
import { isFromAbacatePay } from './webhook-signature';

export const ABACATEPAY_PROVIDER = 'abacatepay';

// Attempts on days 0, 2 and 4: all inside our grace period.
const RETRY_POLICY = { maxRetry: 3, retryEvery: 2 };
const ALREADY_STOPPED = /not active|not found/i;
const SCREEN_PATH = '/app/assinatura';

export type AbacatePayOptions = AbacatePaySettings & { appUrl: string };

/**
 * TeacherHub's subscriptions at AbacatePay. The trial is ours, so the products must have none.
 * The teacher types the card at the provider's checkout, which is where the subscription starts.
 */
export class AbacatePaySubscriptionBilling extends SubscriptionBilling {
  readonly name = ABACATEPAY_PROVIDER;
  private readonly logger = new Logger(AbacatePaySubscriptionBilling.name);
  private readonly client: AbacatePayClient;

  constructor(
    private readonly options: AbacatePayOptions,
    fetch: Fetch,
  ) {
    super();
    this.client = new AbacatePayClient(fetch, options.apiKey);
  }

  async createCheckout({ teacherId, plan }: CheckoutInput): Promise<{ checkoutUrl: string }> {
    const { appUrl, methods, productIds } = this.options;
    const screen = new URL(SCREEN_PATH, appUrl).toString();
    const body = {
      items: [{ id: productIds[plan.id], quantity: 1 }],
      methods,
      externalId: toExternalId({ teacherId, planId: plan.id }, randomUUID()),
      completionUrl: `${screen}?pagamento=ok`,
      returnUrl: screen,
      retryPolicy: RETRY_POLICY,
    };
    try {
      const data = (await this.client.post('/subscriptions/create', body)) as { url?: unknown };
      if (typeof data?.url !== 'string') throw new Error('AbacatePay sent no checkout url');
      return { checkoutUrl: data.url };
    } catch (error) {
      this.logger.error({ err: error }, 'AbacatePay checkout failed');
      throw new ProblemException(
        HttpStatus.BAD_GATEWAY,
        'PAYMENT_PROVIDER_UNAVAILABLE',
        'The payment provider did not answer. Try again in a moment.',
      );
    }
  }

  async cancelSubscription(gatewaySubscriptionId: string): Promise<void> {
    try {
      await this.client.post('/subscriptions/cancel', { id: gatewaySubscriptionId });
    } catch (error) {
      const isStopped =
        error instanceof AbacatePayError && ALREADY_STOPPED.test(error.providerMessage);
      if (!isStopped) throw error;
    }
  }

  parseWebhook(headers: Record<string, string>, rawBody: Buffer): SubscriptionEvent | null {
    if (!isFromAbacatePay({ headers, rawBody }, this.options.webhookSecret)) {
      throw new Error('Invalid webhook signature');
    }
    return toSubscriptionEvent(JSON.parse(rawBody.toString('utf8')));
  }
}

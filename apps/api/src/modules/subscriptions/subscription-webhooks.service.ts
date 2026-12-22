import { HttpStatus, Injectable } from '@nestjs/common';
import { ProblemException } from '../../common/errors';
import { JobsService } from '../../common/jobs';
import { PaymentEventInbox } from '../billing';
import { PROCESS_EVENT_JOB } from './jobs/process-event.job';
import { toStoredEvent } from './stored-event';
import { SubscriptionBilling } from './subscription-billing.port';

/** Keeps the platform's events apart from the teachers' ones in `payment_events`. */
const PLATFORM_SUFFIX = ':platform';

export type Delivery = { gateway: string; headers: Record<string, string>; rawBody: Buffer };

/** Takes webhook deliveries in. They are applied later, by `subscriptions.process-event`. */
@Injectable()
export class SubscriptionWebhooksService {
  constructor(
    private readonly billing: SubscriptionBilling,
    private readonly inbox: PaymentEventInbox,
    private readonly jobs: JobsService,
  ) {}

  async receive({ gateway, headers, rawBody }: Delivery): Promise<void> {
    if (gateway !== this.billing.name) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    const event = this.verify(headers, rawBody);
    if (!event) return;
    const stored = {
      gateway: `${gateway}${PLATFORM_SUFFIX}`,
      externalEventId: event.externalEventId,
      payload: toStoredEvent(event),
    };
    await this.inbox.receive(stored, (eventId, tx) =>
      this.jobs.enqueue(PROCESS_EVENT_JOB, { eventId }, { tx, singletonKey: eventId }),
    );
  }

  private verify(headers: Record<string, string>, rawBody: Buffer) {
    try {
      return this.billing.parseWebhook(headers, rawBody);
    } catch {
      // The reason is not told to the sender, and nothing of the delivery is stored.
      throw new ProblemException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_SIGNATURE',
        'The webhook could not be verified',
      );
    }
  }
}

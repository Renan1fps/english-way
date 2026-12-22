import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler } from '../../../common/jobs';
import { PaymentEventInbox } from '../../billing';
import type { StoredSubscriptionEvent } from '../stored-event';
import { SubscriptionBilling } from '../subscription-billing.port';
import { SubscriptionLifecycleService } from '../subscription-lifecycle.service';

export const PROCESS_EVENT_JOB = 'subscriptions.process-event';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'subscriptions.process-event': { eventId: string };
  }
}

@Injectable()
export class ProcessSubscriptionEventJob {
  constructor(
    private readonly inbox: PaymentEventInbox,
    private readonly lifecycle: SubscriptionLifecycleService,
    private readonly billing: SubscriptionBilling,
    private readonly logger: PinoLogger,
  ) {}

  @JobHandler(PROCESS_EVENT_JOB)
  process({ eventId }: { eventId: string }): Promise<void> {
    return this.inbox.consume(eventId, async (payload, tx) => {
      const event = { ...(payload as StoredSubscriptionEvent), gateway: this.billing.name };
      const error = await this.lifecycle.apply(event, tx);
      if (error) this.logger.warn({ eventId, error }, 'Subscription event was not applied');
      return error;
    });
  }
}

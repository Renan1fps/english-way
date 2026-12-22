import { HttpStatus, Injectable } from '@nestjs/common';
import { ProblemException } from '../../common/errors';
import { JobsService } from '../../common/jobs';
import { PaymentGatewayRegistry } from './gateways/payment-gateway.registry';
import { PROCESS_EVENT_JOB } from './jobs/process-event.job';
import { PaymentEventInbox } from './payment-event-inbox';
import type { GatewayEvent, PaymentGateway } from './payment-gateway.port';

export type Delivery = { gateway: string; headers: Record<string, string>; rawBody: Buffer };

/** Takes webhook deliveries in. They are applied later, by `payments.process-event`. */
@Injectable()
export class WebhooksService {
  constructor(
    private readonly registry: PaymentGatewayRegistry,
    private readonly inbox: PaymentEventInbox,
    private readonly jobs: JobsService,
  ) {}

  async receive({ gateway, headers, rawBody }: Delivery): Promise<void> {
    const adapter = this.registry.find(gateway);
    if (!adapter) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    await this.store(gateway, verify(adapter, headers, rawBody));
  }

  /** The event and its job exist together. A processed event seen again adds neither. */
  private store(gateway: string, event: GatewayEvent): Promise<void> {
    const { externalEventId, externalChargeId, type } = event;
    const payload = { externalChargeId, type, occurredAt: event.occurredAt.toISOString() };
    return this.inbox.receive({ gateway, externalEventId, payload }, (eventId, tx) =>
      this.jobs.enqueue(PROCESS_EVENT_JOB, { eventId }, { tx, singletonKey: eventId }),
    );
  }
}

function verify(adapter: PaymentGateway, headers: Record<string, string>, rawBody: Buffer) {
  try {
    return adapter.parseWebhook(headers, rawBody);
  } catch {
    // The reason is not told to the sender, and nothing of the delivery is stored.
    throw new ProblemException(
      HttpStatus.UNAUTHORIZED,
      'INVALID_SIGNATURE',
      'The webhook could not be verified',
    );
  }
}

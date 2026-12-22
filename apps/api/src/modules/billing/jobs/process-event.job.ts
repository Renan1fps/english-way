import { Injectable } from '@nestjs/common';
import { JobHandler } from '../../../common/jobs';
import { PaymentEventProcessor } from '../payment-event-processor';

export const PROCESS_EVENT_JOB = 'payments.process-event';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'payments.process-event': { eventId: string };
  }
}

@Injectable()
export class ProcessEventJob {
  constructor(private readonly processor: PaymentEventProcessor) {}

  @JobHandler(PROCESS_EVENT_JOB)
  process({ eventId }: { eventId: string }): Promise<void> {
    return this.processor.process(eventId);
  }
}

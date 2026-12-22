import { Injectable } from '@nestjs/common';
import { JobHandler } from '../../../common/jobs';
import { PaymentGatewayRegistry } from '../gateways/payment-gateway.registry';
import { withRetries } from '../gateways/with-retries';

export const CANCEL_AT_GATEWAY_JOB = 'payments.cancel-at-gateway';

type CancelAtGateway = { gateway: string; externalChargeId: string };

declare module '../../../common/jobs' {
  interface JobPayloads {
    'payments.cancel-at-gateway': { gateway: string; externalChargeId: string };
  }
}

@Injectable()
export class CancelAtGatewayJob {
  constructor(private readonly registry: PaymentGatewayRegistry) {}

  /** Best effort: after the last retry the job lands in the dead letter queue. */
  @JobHandler(CANCEL_AT_GATEWAY_JOB)
  async cancel({ gateway, externalChargeId }: CancelAtGateway): Promise<void> {
    const adapter = this.registry.get(gateway);
    await withRetries(() => adapter.cancelCharge(externalChargeId));
  }
}

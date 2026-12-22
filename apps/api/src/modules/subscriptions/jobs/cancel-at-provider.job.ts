import { Injectable } from '@nestjs/common';
import { JobHandler } from '../../../common/jobs';
import { SubscriptionBilling } from '../subscription-billing.port';

export const CANCEL_AT_PROVIDER_JOB = 'subscriptions.cancel-at-provider';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'subscriptions.cancel-at-provider': { gatewaySubscriptionId: string };
  }
}

@Injectable()
export class CancelAtProviderJob {
  constructor(private readonly billing: SubscriptionBilling) {}

  /** For a subscription that was replaced or ran out of grace, so that it charges no more. */
  @JobHandler(CANCEL_AT_PROVIDER_JOB)
  cancel({ gatewaySubscriptionId }: { gatewaySubscriptionId: string }): Promise<void> {
    return this.billing.cancelSubscription(gatewaySubscriptionId);
  }
}

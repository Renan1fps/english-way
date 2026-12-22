import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler } from '../../../common/jobs';
import type { CronPayload } from '../../../common/jobs';
import { SubscriptionLifecycleService } from '../subscription-lifecycle.service';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'subscriptions.expire-trials': CronPayload;
  }
}

@Injectable()
export class ExpireTrialsJob {
  constructor(
    private readonly lifecycle: SubscriptionLifecycleService,
    private readonly logger: PinoLogger,
  ) {}

  /** Daily at 00:45 in Brasília. Ends trials, and the grace of whoever is past due. */
  @JobHandler('subscriptions.expire-trials', { cron: '45 0 * * *' })
  async expire({ scheduledFor }: CronPayload): Promise<void> {
    const changed = await this.lifecycle.expire(new Date(scheduledFor));
    this.logger.info({ scheduledFor, changed }, 'Expired trials and grace periods');
  }
}

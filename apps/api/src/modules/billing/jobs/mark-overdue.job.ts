import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler } from '../../../common/jobs';
import type { CronPayload } from '../../../common/jobs';
import { OverdueService } from '../overdue.service';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'charges.mark-overdue': CronPayload;
  }
}

@Injectable()
export class MarkOverdueJob {
  constructor(
    private readonly overdue: OverdueService,
    private readonly logger: PinoLogger,
  ) {}

  /** Daily at 07:00 in Brasília, after the day's charges were generated. */
  @JobHandler('charges.mark-overdue', { cron: '0 7 * * *' })
  async mark({ scheduledFor }: CronPayload): Promise<void> {
    const marked = await this.overdue.markOverdue(new Date(scheduledFor));
    this.logger.info({ scheduledFor, marked }, 'Marked overdue charges');
  }
}

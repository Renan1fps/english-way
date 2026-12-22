import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler } from '../../common/jobs';
import type { CronPayload } from '../../common/jobs';
import { ContractsService } from './contracts.service';

declare module '../../common/jobs' {
  interface JobPayloads {
    'contracts.expire-credits': CronPayload;
  }
}

@Injectable()
export class ExpireCreditsJob {
  constructor(
    private readonly contracts: ContractsService,
    private readonly logger: PinoLogger,
  ) {}

  /** Daily at 00:30 in Brasília, just after the midnight at which packs expire there. */
  @JobHandler('contracts.expire-credits', { cron: '30 0 * * *' })
  async expire({ scheduledFor }: CronPayload): Promise<void> {
    const expired = await this.contracts.expireCredits(undefined, new Date(scheduledFor));
    this.logger.info({ scheduledFor, expired }, 'Expired pack credits');
  }
}

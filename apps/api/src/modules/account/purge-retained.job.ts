import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { JobHandler } from '../../common/jobs';
import type { CronPayload } from '../../common/jobs';
import { RetainedCharge } from './entities/retained-charge.entity';

declare module '../../common/jobs' {
  interface JobPayloads {
    'account.purge-retained': CronPayload;
  }
}

/** Ends the retention of the anonymized payments. */
@Injectable()
export class PurgeRetainedJob {
  constructor(
    @InjectRepository(RetainedCharge) private readonly retained: Repository<RetainedCharge>,
  ) {}

  @JobHandler('account.purge-retained', { cron: '0 4 * * *' })
  async purge({ scheduledFor }: CronPayload): Promise<void> {
    const today = scheduledFor.slice(0, 'YYYY-MM-DD'.length);
    await this.retained.delete({ purgeAfter: LessThan(today) });
  }
}

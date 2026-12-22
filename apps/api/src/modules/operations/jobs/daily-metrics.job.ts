import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PinoLogger } from 'nestjs-pino';
import type { BaseEntity } from '../../../common/db';
import { JobHandler } from '../../../common/jobs';
import type { CronPayload } from '../../../common/jobs';
import { localDateOf } from '../../contracts';
import { ratio } from '../domain/rates';
import { DailyMetric } from '../entities/daily-metric.entity';
import { METRICS_QUERY } from '../metrics-queries';

type Derived = 'day' | 'logRatio' | 'platformPaidShare' | 'trialConversion';
type Counted = Omit<DailyMetric, keyof BaseEntity | Derived>;

declare module '../../../common/jobs' {
  interface JobPayloads {
    'metrics.daily': CronPayload;
  }
}

@Injectable()
export class DailyMetricsJob {
  constructor(
    @InjectRepository(DailyMetric) private readonly metrics: Repository<DailyMetric>,
    private readonly logger: PinoLogger,
  ) {}

  /** 05:30 in Brasília. Running it again replaces the day's row. */
  @JobHandler('metrics.daily', { cron: '30 5 * * *' })
  async compute({ scheduledFor }: CronPayload): Promise<void> {
    const at = new Date(scheduledFor);
    const [counted]: Counted[] = await this.metrics.query(METRICS_QUERY, [at]);
    const row = {
      day: localDateOf(at, 'America/Sao_Paulo'),
      ...counted!,
      logRatio: ratio(counted!.loggedLessons, counted!.completedLessons),
      platformPaidShare: ratio(counted!.platformPaidCharges, counted!.paidCharges),
      trialConversion: ratio(counted!.convertedTrials, counted!.endedTrials),
    };
    await this.metrics.upsert(row, ['day']);
    this.logger.info({ metrics: row }, 'Daily metrics');
  }
}

import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler } from '../../../common/jobs';
import type { CronPayload } from '../../../common/jobs';
import { AlertsService } from '../alerts.service';
import { exceedsRate, WEBHOOK_FAILURE_RULE } from '../domain/rates';
import type { Counts } from '../domain/rates';

const HOUR_MS = 60 * 60 * 1000;
// An event still unprocessed after this long counts as failed.
const PROCESSING_GRACE_MS = 15 * 60 * 1000;

const WEBHOOKS_OF_THE_HOUR = `
  SELECT count(*)::int AS total,
         count(*) FILTER (
           WHERE error IS NOT NULL OR (processed_at IS NULL AND created_at < $3)
         )::int AS failed
  FROM payment_events WHERE created_at >= $1 AND created_at < $2`;

declare module '../../../common/jobs' {
  interface JobPayloads {
    'operations.check-webhooks': CronPayload;
  }
}

@Injectable()
export class CheckWebhooksJob {
  constructor(
    private readonly dataSource: DataSource,
    private readonly alerts: AlertsService,
    private readonly logger: PinoLogger,
  ) {}

  @JobHandler('operations.check-webhooks', { cron: '*/10 * * * *' })
  async check({ scheduledFor }: CronPayload): Promise<void> {
    const end = new Date(scheduledFor).getTime();
    const parameters = [end - HOUR_MS, end, end - PROCESSING_GRACE_MS].map(
      (instant) => new Date(instant),
    );
    const [counts]: Counts[] = await this.dataSource.query(WEBHOOKS_OF_THE_HOUR, parameters);
    this.logger.info({ ...counts }, 'Webhook events of the last hour');
    if (exceedsRate(counts!, WEBHOOK_FAILURE_RULE)) {
      this.alerts.raise('webhook-failure-rate', { ...counts });
    }
  }
}

import { Injectable } from '@nestjs/common';
import { JobHandler, JobHeartbeats } from '../../../common/jobs';
import type { CronPayload } from '../../../common/jobs';
import { localDateOf } from '../../contracts';
import { AlertsService } from '../alerts.service';

export const CHARGES_TIMEZONE = 'America/Sao_Paulo';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'operations.check-charges-generated': CronPayload;
  }
}

@Injectable()
export class CheckChargesGeneratedJob {
  constructor(
    private readonly heartbeats: JobHeartbeats,
    private readonly alerts: AlertsService,
  ) {}

  /** 08:00 in Brasília: `charges.generate` ran at 06:00 and should have finished. */
  @JobHandler('operations.check-charges-generated', { cron: '0 8 * * *' })
  async check({ scheduledFor }: CronPayload): Promise<void> {
    const period = localDateOf(new Date(scheduledFor), CHARGES_TIMEZONE);
    if (await this.heartbeats.has({ job: 'charges.generate', period })) return;
    this.alerts.raise('charges-generate-missed', { period });
  }
}

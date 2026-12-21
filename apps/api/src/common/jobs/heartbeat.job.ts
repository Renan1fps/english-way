import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler } from './job-handler.decorator';
import type { CronPayload } from './job-payloads';

/** Shows in the logs that the queue, the schedules and the worker are alive. */
@Injectable()
export class HeartbeatJob {
  constructor(private readonly logger: PinoLogger) {}

  @JobHandler('system.heartbeat', { cron: '*/5 * * * *' })
  beat({ scheduledFor }: CronPayload): void {
    this.logger.info({ scheduledFor }, 'Heartbeat');
  }
}

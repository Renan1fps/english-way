import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobRegistry } from './job-registry';
import { PgBossHost } from './pg-boss.host';

/** Receives the jobs that failed their last retry, whatever the cause. */
export const DEAD_LETTER_QUEUE = 'system.dead-letter';

/** Starts pg-boss and declares a queue for each handler. Both processes need them to send. */
@Injectable()
export class JobQueues implements OnModuleInit {
  constructor(
    private readonly host: PgBossHost,
    private readonly registry: JobRegistry,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.host.start();
    await this.host.boss.createQueue(DEAD_LETTER_QUEUE);
    for (const { name, retryLimit, retryBackoff } of this.registry.all()) {
      const options = { retryLimit, retryBackoff, deadLetter: DEAD_LETTER_QUEUE };
      await this.host.boss.createQueue(name, options);
      // createQueue() leaves an existing queue as it was.
      await this.host.boss.updateQueue(name, options);
    }
  }
}

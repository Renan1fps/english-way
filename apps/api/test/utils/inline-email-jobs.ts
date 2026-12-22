import type { INestApplicationContext } from '@nestjs/common';
import { JobRegistry, RecordingJobsService } from '../../src/common/jobs';
import type { EnqueueOptions, JobName, JobPayloads } from '../../src/common/jobs';

/**
 * Records every job and delivers the queued emails at once, so that a test reads the mailbox
 * right after a request. As with the queue, a failed delivery does not fail the caller.
 */
export class InlineEmailJobs extends RecordingJobsService {
  private app?: INestApplicationContext;

  attach(app: INestApplicationContext): void {
    this.app = app;
  }

  async enqueue<N extends JobName>(
    name: N,
    data: JobPayloads[N],
    options: EnqueueOptions = {},
  ): Promise<void> {
    await super.enqueue(name, data, options);
    if (name !== 'notifications.send-email') return;
    await this.app
      ?.get(JobRegistry)
      .run(name, data)
      .catch(() => undefined);
  }
}

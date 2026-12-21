import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { PinoLogger } from 'nestjs-pino';
import type { JobWithMetadata } from 'pg-boss';
import { DEAD_LETTER_QUEUE } from './job-queues';
import { JobRegistry, RegisteredJob } from './job-registry';
import { PgBossHost } from './pg-boss.host';
import type { JobName, JobPayloads } from './job-payloads';
import { scheduledFor } from './scheduled-for';

type Attempt = JobWithMetadata<object>;

/** In the worker process, consumes every queue and registers the cron schedules. */
@Injectable()
export class JobWorker implements OnApplicationBootstrap {
  constructor(
    private readonly host: PgBossHost,
    private readonly registry: JobRegistry,
    private readonly logger: PinoLogger,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.host.isWorker) return;
    for (const job of this.registry.all()) {
      await this.consume(job.name, (attempt) => this.process(job, attempt));
      if (job.cron) await this.host.boss.schedule(job.name, job.cron, {}, { tz: job.tz });
    }
    await this.consume(DEAD_LETTER_QUEUE, async (attempt) => this.reportFinalFailure(attempt));
  }

  /** Runs one attempt and logs it. A rejection makes pg-boss retry or give up. */
  async process(job: RegisteredJob, attempt: Attempt): Promise<void> {
    const startedAt = performance.now();
    const fields = () => ({
      job: job.name,
      jobId: attempt.id,
      durationMs: Math.round(performance.now() - startedAt),
    });
    try {
      await this.registry.run(job.name, this.payloadOf(job, attempt));
      this.logger.info({ ...fields(), outcome: 'completed' }, 'Job run');
    } catch (error) {
      this.logger.error({ ...fields(), outcome: 'failed', err: error }, 'Job run');
      throw withoutDetails(error);
    }
  }

  /** Takes a job from the dead letter queue, which holds the stored error of its last attempt. */
  reportFinalFailure({ sourceName, sourceId, sourceOutput }: Attempt): void {
    const error = Object.assign(new Error(), sourceOutput);
    const fields = { job: sourceName, jobId: sourceId, err: error };
    this.logger.error(fields, 'Job failed after its last retry');
    Sentry.captureException(error, { tags: { job: sourceName }, extra: { jobId: sourceId } });
  }

  private async consume(queue: string, handle: (attempt: Attempt) => Promise<void>): Promise<void> {
    await this.host.boss.work(queue, { includeMetadata: true }, async (attempts: Attempt[]) => {
      for (const attempt of attempts) await handle(attempt);
    });
  }

  private payloadOf(job: RegisteredJob, { data, createdOn }: Attempt): JobPayloads[JobName] {
    const payload = job.cron
      ? { scheduledFor: scheduledFor({ cron: job.cron, tz: job.tz }, createdOn), ...data }
      : data;
    // The queue name ties the data to its type, which TypeScript cannot follow at runtime.
    return payload as JobPayloads[JobName];
  }
}

/** pg-boss stores every field of a thrown error, and query errors carry the bound values. */
function withoutDetails(error: unknown): Error {
  const { name, message, stack } = error instanceof Error ? error : new Error(String(error));
  return Object.assign(new Error(message), { name, stack });
}

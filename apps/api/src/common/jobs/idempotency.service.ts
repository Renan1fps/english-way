import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../clock';
import { runInTransaction } from '../db';
import { jobContext } from './job-context';
import { JobRun } from './job-run.entity';

/** `result` of a skipped run is the stored one, as it comes back from JSON. */
export type IdempotentRun<T> = { skipped: false; result: T } | { skipped: true; result: unknown };

/**
 * Keeps a side effect, such as an email, from happening twice. Business uniqueness (unique
 * constraints) stays the primary guard.
 */
@Injectable()
export class IdempotencyService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  /** A failed `work` releases the key, so a retry runs it again. */
  runIdempotent<T>(key: string, work: () => Promise<T>): Promise<IdempotentRun<T>> {
    return runInTransaction(this.dataSource, async (manager) => {
      const run = await this.lock(manager, key);
      if (run.finishedAt) return { skipped: true, result: run.result };
      const result = await work();
      await manager.save(Object.assign(run, { finishedAt: this.clock.now(), result }));
      return { skipped: false, result };
    });
  }

  /** Holds the key's row until commit, so a concurrent run of the same key waits here. */
  private async lock(manager: EntityManager, key: string): Promise<JobRun> {
    const job = jobContext.getStore() ?? null;
    await manager
      .createQueryBuilder()
      .insert()
      .into(JobRun)
      .values({ key, job, startedAt: this.clock.now() })
      .orIgnore()
      .execute();
    return manager.findOneOrFail(JobRun, { where: { key }, lock: { mode: 'pessimistic_write' } });
  }
}

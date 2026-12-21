import { Injectable } from '@nestjs/common';
import type { JobName, JobPayloads } from './job-payloads';
import { EnqueueOptions, JobsService } from './jobs.service';
import { PgBossHost } from './pg-boss.host';
import { transactionDb } from './transaction-db';

@Injectable()
export class PgBossJobsService extends JobsService {
  constructor(private readonly host: PgBossHost) {
    super();
  }

  async enqueue<N extends JobName>(
    name: N,
    data: JobPayloads[N],
    { singletonKey, startAfter, tx }: EnqueueOptions = {},
  ): Promise<void> {
    const options = { ...(startAfter && { startAfter }), ...(tx && { db: transactionDb(tx) }) };
    if (!singletonKey) {
      await this.host.boss.send(name, data as object, options);
      return;
    }
    // upsert() locks the waiting job until the transaction commits, so a worker cannot take it
    // and miss the change that asked for it.
    await this.host.boss.upsert(name, data as object, { ...options, singletonKey });
  }
}

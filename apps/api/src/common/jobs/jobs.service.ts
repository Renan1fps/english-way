import type { EntityManager } from 'typeorm';
import type { JobName, JobPayloads } from './job-payloads';

export type EnqueueOptions = {
  /**
   * Collapses jobs still waiting: one stays queued per key, with the latest data. The waiting job
   * keeps its `startAfter` unless another is given.
   */
  singletonKey?: string;
  startAfter?: Date;
  /** Stores the job in this transaction, so it exists only if the transaction commits. */
  tx?: EntityManager;
};

export abstract class JobsService {
  abstract enqueue<N extends JobName>(
    name: N,
    data: JobPayloads[N],
    options?: EnqueueOptions,
  ): Promise<void>;
}

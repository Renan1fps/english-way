import type { JobName, JobPayloads } from './job-payloads';
import { EnqueueOptions, JobsService } from './jobs.service';

export type RecordedJob = { name: JobName; data: unknown; options: EnqueueOptions };

/** Test double that records what was enqueued instead of storing it. */
export class RecordingJobsService extends JobsService {
  readonly jobs: RecordedJob[] = [];

  async enqueue<N extends JobName>(
    name: N,
    data: JobPayloads[N],
    options: EnqueueOptions = {},
  ): Promise<void> {
    this.jobs.push({ name, data, options });
  }
}

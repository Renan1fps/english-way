import { SetMetadata } from '@nestjs/common';
import type { JobName, JobPayloads } from './job-payloads';

export const JOB_HANDLER = Symbol('job-handler');

const DEFAULT_RETRY_LIMIT = 3;
const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

export type JobHandlerOptions = {
  retryLimit?: number;
  retryBackoff?: boolean;
  /** Also runs the job on this schedule, with `scheduledFor` in its data. */
  cron?: string;
  /** Zone the cron expression is read in. */
  tz?: string;
};

export type JobDefinition = {
  name: JobName;
  retryLimit: number;
  retryBackoff: boolean;
  cron?: string;
  tz: string;
};

/** Marks the provider method that processes a job. Each job has exactly one. */
export function JobHandler<N extends JobName>(name: N, options: JobHandlerOptions = {}) {
  const definition: JobDefinition = {
    retryLimit: DEFAULT_RETRY_LIMIT,
    retryBackoff: true,
    tz: DEFAULT_TIMEZONE,
    ...options,
    name,
  };
  return <T extends (data: JobPayloads[N]) => unknown>(
    target: object,
    method: string | symbol,
    descriptor: TypedPropertyDescriptor<T>,
  ): void => {
    SetMetadata(JOB_HANDLER, definition)(target, method, descriptor);
  };
}

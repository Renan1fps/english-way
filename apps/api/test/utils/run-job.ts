import type { INestApplicationContext } from '@nestjs/common';
import { JobName, JobPayloads, JobRegistry } from '../../src/common/jobs';

/** Invokes the handler of a job as the worker would, without the queue. */
export function runJob<N extends JobName>(
  app: INestApplicationContext,
  name: N,
  data: JobPayloads[N],
): Promise<unknown> {
  return app.get(JobRegistry).run(name, data);
}

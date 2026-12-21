import { Global, Module } from '@nestjs/common';
import { JOBS_WORKER_MODE } from './pg-boss.host';

/** Switches JobsModule to worker mode. Only the worker process imports it. */
@Global()
@Module({
  providers: [{ provide: JOBS_WORKER_MODE, useValue: true }],
  exports: [JOBS_WORKER_MODE],
})
export class JobsWorkerModule {}

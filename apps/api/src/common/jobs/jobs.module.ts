import { Global, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { HeartbeatJob } from './heartbeat.job';
import { IdempotencyService } from './idempotency.service';
import { JobHeartbeats } from './job-heartbeats';
import { JobQueues } from './job-queues';
import { JobRegistry } from './job-registry';
import { JobWorker } from './job-worker';
import { JobsService } from './jobs.service';
import { PgBossJobsService } from './pg-boss-jobs.service';
import { PgBossHost } from './pg-boss.host';
import { QueueLagIndicator } from './queue-lag.health';

@Global()
@Module({
  imports: [DiscoveryModule],
  providers: [
    PgBossHost,
    JobRegistry,
    JobQueues,
    JobWorker,
    QueueLagIndicator,
    IdempotencyService,
    HeartbeatJob,
    JobHeartbeats,
    { provide: JobsService, useClass: PgBossJobsService },
  ],
  exports: [JobsService, IdempotencyService, JobRegistry, JobHeartbeats],
})
export class JobsModule {}

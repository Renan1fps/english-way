import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Clock } from '../clock';
import { JobRun } from './job-run.entity';
import type { JobName } from './job-payloads';

export type Heartbeat = { job: JobName; period: string };

const keyOf = ({ job, period }: Heartbeat) => `heartbeat:${job}:${period}`;

/** A row in `job_runs` that says a scheduled job finished its work for a period. */
@Injectable()
export class JobHeartbeats {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  async record(heartbeat: Heartbeat): Promise<void> {
    const now = this.clock.now();
    const row = { key: keyOf(heartbeat), job: heartbeat.job, startedAt: now, finishedAt: now };
    await this.dataSource
      .createQueryBuilder()
      .insert()
      .into(JobRun)
      .values(row)
      .orIgnore()
      .execute();
  }

  has(heartbeat: Heartbeat): Promise<boolean> {
    return this.dataSource.getRepository(JobRun).existsBy({ key: keyOf(heartbeat) });
  }
}

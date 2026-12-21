import { Injectable, OnModuleInit } from '@nestjs/common';
import type { HealthIndicatorResult } from '@nestjs/terminus';
import { PinoLogger } from 'nestjs-pino';
import { DataSource } from 'typeorm';
import { HealthRegistry } from '../health';

export const QUEUE_LAG_LIMIT_SECONDS = 10 * 60;

// A deferred or retrying job only starts waiting once it is due.
const OLDEST_WAITING_JOB = `
  SELECT COALESCE(EXTRACT(EPOCH FROM now() - min(GREATEST(created_on, start_after))), 0)::int
    AS "lagSeconds"
  FROM pgboss.job
  WHERE state < 'active' AND start_after <= now() AND NOT blocked
`;

/**
 * Reports how long the oldest due job has waited. A lagging worker is `degraded` and not `down`:
 * the API still serves, and restarting it would not help.
 */
@Injectable()
export class QueueLagIndicator implements OnModuleInit {
  constructor(
    private readonly registry: HealthRegistry,
    private readonly dataSource: DataSource,
    private readonly logger: PinoLogger,
  ) {}

  onModuleInit(): void {
    this.registry.register(() => this.check());
  }

  private async check(): Promise<HealthIndicatorResult> {
    try {
      const [{ lagSeconds }] = await this.dataSource.query(OLDEST_WAITING_JOB);
      const degraded = lagSeconds > QUEUE_LAG_LIMIT_SECONDS;
      return { queue: { status: 'up', lagSeconds, degraded } };
    } catch (error) {
      this.logger.error({ err: error }, 'Queue lag check failed');
      return { queue: { status: 'down' } };
    }
  }
}

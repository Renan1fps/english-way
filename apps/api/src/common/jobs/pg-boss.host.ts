import {
  BeforeApplicationShutdown,
  Inject,
  Injectable,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { PinoLogger } from 'nestjs-pino';
import { PgBoss } from 'pg-boss';
import { AppConfig } from '../config';

/** Provided only by the worker process. */
export const JOBS_WORKER_MODE = Symbol('jobs-worker-mode');

// The API only sends, so it needs few connections of its own.
const SENDER_POOL_SIZE = 2;

/**
 * Owns the pg-boss instance. The worker consumes queues and runs schedules over a direct
 * connection (ADR-010); the API only sends.
 */
@Injectable()
export class PgBossHost implements BeforeApplicationShutdown, OnApplicationShutdown {
  readonly boss: PgBoss;
  readonly isWorker: boolean;

  constructor(
    config: AppConfig,
    logger: PinoLogger,
    @Optional() @Inject(JOBS_WORKER_MODE) workerMode?: boolean,
  ) {
    this.isWorker = workerMode ?? false;
    this.boss = new PgBoss(
      this.isWorker
        ? { connectionString: config.databaseDirectUrl }
        : {
            connectionString: config.databaseUrl,
            max: SENDER_POOL_SIZE,
            supervise: false,
            schedule: false,
          },
    );
    // Without a listener, an error event would crash the process.
    this.boss.on('error', (error) => {
      logger.error({ err: error }, 'pg-boss error');
      Sentry.captureException(error);
    });
    this.boss.on('warning', (warning) => logger.warn({ warning }, 'pg-boss warning'));
  }

  async start(): Promise<void> {
    await this.boss.start();
  }

  /** Lets running handlers finish while the database is still open, and can still enqueue. */
  async beforeApplicationShutdown(): Promise<void> {
    await this.boss.stop({ graceful: true, close: false });
  }

  /** Closes the pool once the HTTP server takes no more requests. */
  async onApplicationShutdown(): Promise<void> {
    await this.boss.stop();
  }
}

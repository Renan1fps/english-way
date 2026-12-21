import { Injectable } from '@nestjs/common';
import { IdempotencyService, JobHandler } from '../../src/common/jobs';

declare module '../../src/common/jobs' {
  interface JobPayloads {
    'test.echo': { value: string };
    'test.fail': { value: string };
  }
}

export class QueryLikeError extends Error {
  readonly parameters = ['bound-secret'];
}

/** Handlers that exist only in tests, discovered like those of any module. */
@Injectable()
export class TestJobs {
  readonly echoed: string[] = [];
  readonly keys: unknown[] = [];

  constructor(private readonly idempotency: IdempotencyService) {}

  @JobHandler('test.echo', { retryLimit: 0 })
  echo({ value }: { value: string }): void {
    this.echoed.push(value);
  }

  @JobHandler('test.fail', { retryLimit: 1, retryBackoff: false })
  async fail({ value }: { value: string }): Promise<void> {
    await this.idempotency.runIdempotent(`test.fail:${value}`, async () => {
      throw new QueryLikeError(`boom ${value}`);
    });
  }
}

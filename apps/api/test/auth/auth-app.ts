import { getStorageToken } from '@nestjs/throttler';
import type { ThrottlerStorageService } from '@nestjs/throttler';
import type { Response } from 'supertest';
import request from 'supertest';
import { JobsService } from '../../src/common/jobs';
import { Mailer } from '../../src/modules/notifications';
import type { InMemoryMailer } from '../../src/modules/notifications';
import { createTestApp, truncateAll } from '../utils';
import { InlineEmailJobs } from '../utils/inline-email-jobs';
import type { TestAppOverrides } from '../utils';

/** The `th_session=<token>` pair of a response, or undefined when it set no session cookie. */
export function sessionCookieOf(response: Response): string | undefined {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find((cookie) => cookie.startsWith('th_session='));
}

export function tokenOf(cookie: string | undefined): string {
  return /^th_session=([^;]*)/.exec(cookie ?? '')?.[1] ?? '';
}

export async function createAuthApp(overrides: TestAppOverrides = {}) {
  const jobs = new InlineEmailJobs();
  const providers = [{ provide: JobsService, useValue: jobs }, ...(overrides.providers ?? [])];
  const context = await createTestApp({ ...overrides, providers });
  jobs.attach(context.app);
  const mailer = context.app.get<InMemoryMailer>(Mailer);
  const limits = context.app.get<ThrottlerStorageService>(getStorageToken());
  return {
    ...context,
    mailer,
    jobs,
    /** A client with no cookies, unlike the shared `http` agent. */
    anonymous: () => request(context.app.getHttpServer()),
    /** Empties the database, the mailbox, the rate limit counters and the clock. */
    async reset(): Promise<void> {
      await truncateAll();
      mailer.sent.length = 0;
      jobs.jobs.length = 0;
      limits.onApplicationShutdown();
      context.clock.set('2027-01-15T12:00:00Z');
    },
  };
}

export type AuthApp = Awaited<ReturnType<typeof createAuthApp>>;

export function linkToken(mailer: InMemoryMailer): string {
  const link = mailer.sent.at(-1)?.data.link ?? '';
  return new URL(link).searchParams.get('token') ?? '';
}

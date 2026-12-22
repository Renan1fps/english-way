import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as Sentry from '@sentry/nestjs';
import type { PgBoss } from 'pg-boss';
import { setTimeout as sleep } from 'node:timers/promises';
import { DataSource } from 'typeorm';
import { Clock, FixedClock } from '../../src/common/clock';
import { JobsService } from '../../src/common/jobs';
import { HeartbeatJob } from '../../src/common/jobs/heartbeat.job';
import { PgBossHost } from '../../src/common/jobs/pg-boss.host';
import { WorkerModule } from '../../src/worker.module';
import { runJob, truncateAll } from '../utils';
import { TestJobs } from './jobs.fixtures';

const POLL_MS = 100;
const WAIT_LIMIT_MS = 20_000;

async function waitFor(condition: () => boolean | Promise<boolean>): Promise<void> {
  for (let waited = 0; waited < WAIT_LIMIT_MS; waited += POLL_MS) {
    if (await condition()) return;
    await sleep(POLL_MS);
  }
  throw new Error('Condition not met in time');
}

jest.mock('@sentry/nestjs', () => ({
  ...jest.requireActual('@sentry/nestjs'),
  captureException: jest.fn(),
}));

describe('Processo worker', () => {
  let app: INestApplicationContext;
  let boss: PgBoss;
  let handlers: TestJobs;
  let beat: jest.SpyInstance<void, Parameters<HeartbeatJob['beat']>>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [WorkerModule],
      providers: [TestJobs],
    })
      .overrideProvider(Clock)
      .useValue(new FixedClock())
      .compile();
    app = await moduleRef.init();
    // After init: a spy on the prototype would hide the decorator metadata from discovery.
    beat = jest.spyOn(app.get(HeartbeatJob), 'beat');
    boss = app.get(PgBossHost).boss;
    handlers = app.get(TestJobs);
  });

  afterAll(async () => {
    // Stops the workers and supervision first: deleteAllJobs() truncates the job tables, which
    // deadlocks with their queries. The pool stays open until the app closes.
    await boss.stop({ graceful: true, close: false });
    try {
      await boss.unschedule('system.heartbeat');
      await boss.deleteAllJobs();
    } finally {
      // A worker left running keeps Jest from ever exiting.
      await app.close();
    }
    await truncateAll();
  });

  test('Deve agendar o heartbeat a cada 5 minutos no fuso de São Paulo', async () => {
    await expect(boss.getSchedules('system.heartbeat')).resolves.toMatchObject([
      { cron: '*/5 * * * *', timezone: 'America/Sao_Paulo' },
    ]);
  });

  test('Deve processar o system.heartbeat com scheduledFor da ocorrência', async () => {
    await boss.send('system.heartbeat', {});
    await waitFor(() => beat.mock.calls.length > 0);
    const [payload] = beat.mock.calls[0]!;
    expect(payload.scheduledFor).toMatch(/T\d\d:\d[05]:00\.000Z$/);
    await waitFor(async () => {
      const found = await boss.findJobs('system.heartbeat', {});
      return found.some((job) => job.state === 'completed');
    });
  });

  test('Deve processar o job enfileirado', async () => {
    await app.get(JobsService).enqueue('test.echo', { value: 'round-trip' });
    await waitFor(() => handlers.echoed.includes('round-trip'));
  });

  test('Deve reportar ao Sentry apenas depois da última tentativa, sem os parâmetros', async () => {
    await app.get(JobsService).enqueue('test.fail', { value: 'x' });
    const reported = jest.mocked(Sentry.captureException);
    await waitFor(() => reported.mock.calls.length > 0);
    const [job] = await boss.findJobs('test.fail', {});
    expect(job).toMatchObject({ state: 'failed', retryCount: 1 });
    expect(job!.output).toMatchObject({ message: 'boom x' });
    expect(JSON.stringify(job!.output)).not.toContain('bound-secret');
    expect(reported).toHaveBeenCalledTimes(1);
    const [error, context] = reported.mock.calls[0]!;
    expect(error).toHaveProperty('message', 'boom x');
    expect(context).toEqual({ tags: { job: 'test.fail' }, extra: { jobId: job!.id } });
    await expect(
      app.get(DataSource).query("SELECT * FROM job_runs WHERE key LIKE 'test.fail:%'"),
    ).resolves.toEqual([]);
  });

  test('Deve chamar o handler direto pelo runJob, sem a fila', async () => {
    await runJob(app, 'test.echo', { value: 'direct' });
    expect(handlers.echoed).toContain('direct');
    await expect(boss.findJobs('test.echo', { data: { value: 'direct' } })).resolves.toEqual([]);
  });
});

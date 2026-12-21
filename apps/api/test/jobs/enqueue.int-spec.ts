import type { NestExpressApplication } from '@nestjs/platform-express';
import type { PgBoss } from 'pg-boss';
import { DataSource } from 'typeorm';
import { runInTransaction } from '../../src/common/db';
import { JobRegistry, JobsService } from '../../src/common/jobs';
import { PgBossHost } from '../../src/common/jobs/pg-boss.host';
import { createTestApp } from '../utils';
import { TestJobs } from './jobs.fixtures';

describe('JobsService no processo da API', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let jobs: JobsService;
  let boss: PgBoss;

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp({ jobHandlers: [TestJobs] }));
    jobs = app.get(JobsService);
    boss = app.get(PgBossHost).boss;
  });

  beforeEach(async () => {
    await boss.deleteAllJobs();
  });

  afterAll(async () => {
    await boss.deleteAllJobs();
    await app.close();
  });

  function queued(key?: string) {
    return boss.findJobs<{ value: string }>('test.echo', key ? { key } : {});
  }

  test('Deve descobrir os métodos decorados e criar as filas com as opções', async () => {
    const names = app
      .get(JobRegistry)
      .all()
      .map((job) => job.name);
    expect(names).toEqual(expect.arrayContaining(['system.heartbeat', 'test.echo', 'test.fail']));
    await expect(boss.getQueue('test.fail')).resolves.toMatchObject({
      retryLimit: 1,
      retryBackoff: false,
      deadLetter: 'system.dead-letter',
    });
  });

  test('Não deve consumir filas nem agendar tarefas', async () => {
    expect(app.get(PgBossHost).isWorker).toBe(false);
    await jobs.enqueue('test.echo', { value: 'a' });
    expect(boss.getWipData()).toEqual([]);
    await expect(queued()).resolves.toMatchObject([{ state: 'created' }]);
  });

  test.each([undefined, 'lesson-1'])(
    'Não deve criar o job quando a transação é desfeita (singletonKey %s)',
    async (singletonKey) => {
      const work = runInTransaction(dataSource, async (tx) => {
        await jobs.enqueue('test.echo', { value: 'a' }, { tx, singletonKey });
        throw new Error('rollback');
      });
      await expect(work).rejects.toThrow('rollback');
      await expect(queued()).resolves.toEqual([]);
    },
  );

  test.each([undefined, 'lesson-1'])(
    'Deve criar o job somente no commit da transação (singletonKey %s)',
    async (singletonKey) => {
      await runInTransaction(dataSource, async (tx) => {
        await jobs.enqueue('test.echo', { value: 'a' }, { tx, singletonKey });
        await expect(queued()).resolves.toEqual([]);
      });
      await expect(queued()).resolves.toMatchObject([{ data: { value: 'a' } }]);
    },
  );

  test('Deve manter um único job na fila por singletonKey, com os dados mais novos', async () => {
    await jobs.enqueue('test.echo', { value: 'old' }, { singletonKey: 'lesson-1' });
    await runInTransaction(dataSource, (tx) =>
      jobs.enqueue('test.echo', { value: 'new' }, { singletonKey: 'lesson-1', tx }),
    );
    await jobs.enqueue('test.echo', { value: 'other' }, { singletonKey: 'lesson-2' });
    await expect(queued('lesson-1')).resolves.toMatchObject([{ data: { value: 'new' } }]);
    await expect(queued()).resolves.toHaveLength(2);
  });

  test.each([undefined, 'lesson-1'])(
    'Deve adiar o job até startAfter, com as opções da fila (singletonKey %s)',
    async (singletonKey) => {
      const startAfter = new Date('2099-01-01T00:00:00Z');
      await jobs.enqueue('test.echo', { value: 'a' }, { startAfter, singletonKey });
      await expect(queued()).resolves.toMatchObject([
        { startAfter, retryLimit: 0, deadLetter: 'system.dead-letter' },
      ]);
    },
  );

  test('Não deve aceitar o manager de fora de uma transação', async () => {
    const work = jobs.enqueue('test.echo', { value: 'a' }, { tx: dataSource.manager });
    await expect(work).rejects.toThrow('open transaction');
    await expect(queued()).resolves.toEqual([]);
  });
});

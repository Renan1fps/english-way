import type { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import type { FixedClock } from '../../src/common/clock';
import { IdempotencyService } from '../../src/common/jobs';
import { createTestApp, truncateAll } from '../utils';

describe('runIdempotent', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let clock: FixedClock;
  let idempotency: IdempotencyService;

  beforeAll(async () => {
    ({ app, dataSource, clock } = await createTestApp());
    idempotency = app.get(IdempotencyService);
  });

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await app.close();
  });

  test('Deve executar uma única vez e devolver o resultado guardado', async () => {
    const work = jest.fn(async () => ({ sent: 1 }));
    const first = await idempotency.runIdempotent('email:1', work);
    const second = await idempotency.runIdempotent('email:1', work);
    expect(work).toHaveBeenCalledTimes(1);
    expect(first).toEqual({ skipped: false, result: { sent: 1 } });
    expect(second).toEqual({ skipped: true, result: { sent: 1 } });
    const rows = await dataSource.query('SELECT key, job, finished_at FROM job_runs');
    expect(rows).toEqual([{ key: 'email:1', job: null, finished_at: clock.now() }]);
  });

  test('Deve executar uma única vez com chamadas simultâneas', async () => {
    const work = jest.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));
    const runs = await Promise.all([
      idempotency.runIdempotent('email:2', work),
      idempotency.runIdempotent('email:2', work),
    ]);
    expect(work).toHaveBeenCalledTimes(1);
    expect(runs.map((run) => run.skipped).sort()).toEqual([false, true]);
  });

  test('Deve executar de novo depois de uma falha', async () => {
    const work = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('ok');
    await expect(idempotency.runIdempotent('email:3', work)).rejects.toThrow('offline');
    await expect(idempotency.runIdempotent('email:3', work)).resolves.toMatchObject({
      skipped: false,
      result: 'ok',
    });
    expect(work).toHaveBeenCalledTimes(2);
  });
});

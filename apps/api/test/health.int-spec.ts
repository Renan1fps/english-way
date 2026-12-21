import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import { DataSource } from 'typeorm';
import { FIXED_CLOCK_START } from '../src/common/clock';
import { HealthRegistry } from '../src/common/health';
import { JobsService } from '../src/common/jobs';
import { PgBossHost } from '../src/common/jobs/pg-boss.host';
import { createTestApp } from './utils';

describe('GET /api/v1/health', () => {
  let app: NestExpressApplication;
  let http: TestAgent;
  let dataSource: DataSource;

  beforeAll(async () => {
    ({ app, http, dataSource } = await createTestApp());
    await app.get(PgBossHost).boss.deleteAllJobs();
  });

  afterAll(async () => {
    await app.close();
  });

  test('Deve responder 200 com o banco de dados no ar', async () => {
    const response = await http.get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', info: { database: { status: 'up' } } });
  });

  test('Deve informar o atraso da fila', async () => {
    const response = await http.get('/api/v1/health');
    expect(response.body.info.queue).toEqual({ status: 'up', lagSeconds: 0, degraded: false });
  });

  test.each([
    ['11 minutes', true],
    ['9 minutes', false],
  ])('Deve responder 200 com um job esperando há %s (degraded: %s)', async (age, degraded) => {
    const boss = app.get(PgBossHost).boss;
    await app.get(JobsService).enqueue('system.heartbeat', { scheduledFor: FIXED_CLOCK_START });
    await dataSource.query(
      `UPDATE pgboss.job SET created_on = now() - $1::interval, start_after = now() - $1::interval
       WHERE name = 'system.heartbeat'`,
      [age],
    );
    const response = await http.get('/api/v1/health');
    await boss.deleteAllJobs();
    expect(response.status).toBe(200);
    expect(response.body.info.queue).toMatchObject({ status: 'up', degraded });
    expect(response.body.info.queue.lagSeconds).toBeGreaterThanOrEqual(9 * 60);
  });

  test('Não deve contar um job agendado para o futuro', async () => {
    const startAfter = new Date('2099-01-01T00:00:00Z');
    const boss = app.get(PgBossHost).boss;
    await app
      .get(JobsService)
      .enqueue('system.heartbeat', { scheduledFor: FIXED_CLOCK_START }, { startAfter });
    await dataSource.query(`UPDATE pgboss.job SET created_on = now() - interval '1 day'`);
    const response = await http.get('/api/v1/health');
    await boss.deleteAllJobs();
    expect(response.body.info.queue).toMatchObject({ lagSeconds: 0, degraded: false });
  });

  test('Deve falhar com 503 quando uma verificação registrada está fora', async () => {
    app.get(HealthRegistry).register(() => ({ queue: { status: 'down' } }));
    const response = await http.get('/api/v1/health');
    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      status: 'error',
      info: { database: { status: 'up' } },
      error: { queue: { status: 'down' } },
    });
  });
});

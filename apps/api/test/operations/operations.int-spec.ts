import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppConfig } from '../../src/common/config';
import { AlertsService } from '../../src/modules/operations/alerts.service';
import { DailyMetric } from '../../src/modules/operations/entities/daily-metric.entity';
import { createLesson } from '../factories/lesson.factory';
import { createTestApp, runJob, truncateAll } from '../utils';
import { seedTenant } from '../utils/seed-tenant';

const AT = '2027-01-15T11:00:00Z';
const alerts = { raise: jest.fn() };
let app: NestExpressApplication;
let dataSource: DataSource;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp({
    providers: [{ provide: AlertsService, useValue: alerts }],
  }));
});

beforeEach(async () => {
  await truncateAll();
  jest.clearAllMocks();
});

afterAll(async () => {
  await app.close();
});

const checkCharges = () => runJob(app, 'operations.check-charges-generated', { scheduledFor: AT });
const checkWebhooks = () => runJob(app, 'operations.check-webhooks', { scheduledFor: AT });

async function webhook(id: string, columns: { error?: string; processed: boolean }) {
  const sql = `INSERT INTO payment_events
    (gateway, external_event_id, payload, created_at, processed_at, error)
    VALUES ('fake', $1, '{}', $2, $3, $4)`;
  const createdAt = new Date('2027-01-15T10:30:00Z');
  const processedAt = columns.processed ? createdAt : null;
  await dataSource.query(sql, [id, createdAt, processedAt, columns.error ?? null]);
}

test('Deve alertar quando as cobranças do dia não foram geradas até as 08:00', async () => {
  await checkCharges();
  expect(alerts.raise).toHaveBeenCalledWith('charges-generate-missed', { period: '2027-01-15' });
});

test('Não deve alertar depois que a geração do dia terminou', async () => {
  await runJob(app, 'charges.generate', { scheduledFor: '2027-01-15T09:00:00Z' });
  await checkCharges();
  expect(alerts.raise).not.toHaveBeenCalled();
});

test('Deve alertar quando mais de 5% dos webhooks da hora falham', async () => {
  await webhook('ok', { processed: true });
  await webhook('failed', { processed: true, error: 'UNKNOWN_CHARGE' });
  await webhook('stuck', { processed: false });

  await checkWebhooks();

  expect(alerts.raise).toHaveBeenCalledWith('webhook-failure-rate', { total: 3, failed: 2 });
});

test('Não deve alertar quando os webhooks são processados', async () => {
  await webhook('ok', { processed: true });
  await checkWebhooks();
  expect(alerts.raise).not.toHaveBeenCalled();
});

test('Deve gravar as métricas do dia uma única vez', async () => {
  const tenant = await seedTenant(app, dataSource);
  const { teacherId, studentId, lesson } = tenant;
  await dataSource.query(`UPDATE lessons SET status = 'completed', starts_at = $1`, [
    new Date('2027-01-14T12:00:00Z'),
  ]);
  await dataSource.query('UPDATE lesson_logs SET created_at = $1 WHERE lesson_id = $2', [
    new Date('2027-01-14T13:30:00Z'),
    lesson.id,
  ]);
  await createLesson(dataSource, {
    teacherId,
    studentId,
    status: 'completed',
    startsAt: new Date('2027-01-13T12:00:00Z'),
  });
  await dataSource.query('UPDATE users SET last_seen_at = $1', [new Date(AT)]);

  await runJob(app, 'metrics.daily', { scheduledFor: AT });
  await runJob(app, 'metrics.daily', { scheduledFor: AT });

  const rows = await dataSource.getRepository(DailyMetric).find();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    day: '2027-01-15',
    weeklyActiveTeachers: 1,
    monthlyActiveStudents: 1,
    completedLessons: 2,
    loggedLessons: 1,
    logRatio: 0.5,
    medianMinutesToLog: 30,
    paidCharges: 1,
    platformPaidCharges: 0,
    platformPaidShare: 0,
    endedTrials: 0,
    trialConversion: null,
  });
});

describe('POST /dev/jobs/:name', () => {
  const run = (server: NestExpressApplication, name: string) =>
    request(server.getHttpServer()).post(`/api/v1/dev/jobs/${name}`);

  test('Não deve existir sem E2E_TEST_ENDPOINTS', async () => {
    await run(app, 'metrics.daily').expect(404);
  });

  test('Deve rodar só jobs agendados quando habilitado', async () => {
    const enabled = jest.spyOn(app.get(AppConfig), 'e2eTestEndpoints', 'get').mockReturnValue(true);
    await run(app, 'metrics.daily').expect(204);
    await run(app, 'notifications.send-email').expect(404);
    await run(app, 'nope').expect(404);
    expect(await dataSource.getRepository(DailyMetric).count()).toBe(1);
    enabled.mockRestore();
  });
});

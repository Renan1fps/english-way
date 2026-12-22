import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import { InMemoryStorage, StorageService } from '../../src/common/storage';
import { RetainedCharge } from '../../src/modules/account/entities/retained-charge.entity';
import { GoogleCalendarClient } from '../../src/modules/calendar/google-calendar.client';
import { FACTORY_PASSWORD } from '../factories/user.factory';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createTestApp, runJob, truncateAll } from '../utils';
import { seedTenant } from '../utils/seed-tenant';
import type { Tenant } from '../utils/seed-tenant';

const TEACHER_ACCOUNT = '/api/v1/teacher/account';
const STUDENT_ACCOUNT = '/api/v1/student/account';
const EXPORT = '/api/v1/me/export';
const PASSWORD = { password: FACTORY_PASSWORD };
const TENANT_TABLES = [
  'students',
  'contracts',
  'contract_pauses',
  'credit_entries',
  'lessons',
  'lesson_logs',
  'log_items',
  'makeup_credits',
  'materials',
  'charges',
  'calendar_connections',
  'teacher_payment_accounts',
  'subscriptions',
  'availability_windows',
];

const storage = new InMemoryStorage();
const jobs = new RecordingJobsService();
const google = { revoke: jest.fn() };
let app: NestExpressApplication;
let dataSource: DataSource;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp({
    providers: [
      { provide: StorageService, useValue: storage },
      { provide: JobsService, useValue: jobs },
      { provide: GoogleCalendarClient, useValue: google },
    ],
  }));
});

beforeEach(async () => {
  await truncateAll();
  storage.clear();
  jobs.jobs.length = 0;
  jest.clearAllMocks();
});

afterAll(async () => {
  await app.close();
});

async function seed(): Promise<Tenant> {
  const tenant = await seedTenant(app, dataSource);
  storage.put(tenant.storageKey, { mime: 'application/pdf', sizeBytes: 10 });
  // An upload that never became a material.
  storage.put(`teachers/${tenant.teacherId}/materials/orphan.pdf`, { mime: 'a', sizeBytes: 1 });
  return tenant;
}

async function rowsOf(table: string, teacherId: string): Promise<number> {
  const sql = `SELECT count(*)::int AS total FROM ${table} WHERE teacher_id = $1`;
  return (await dataSource.query(sql, [teacherId]))[0].total;
}

async function userExists(id: string): Promise<boolean> {
  const found = await dataSource.query('SELECT 1 FROM users WHERE id = $1', [id]);
  return found.length === 1;
}

describe('DELETE /teacher/account', () => {
  test('Deve apagar as linhas e os arquivos do professor e revogar as sessões', async () => {
    const mine = await seed();
    const other = await seed();

    await mine.agent.delete(TEACHER_ACCOUNT).send(PASSWORD).expect(204);

    for (const table of TENANT_TABLES) {
      expect([table, await rowsOf(table, mine.teacherId)]).toEqual([table, 0]);
      expect([table, await rowsOf(table, other.teacherId)]).not.toEqual([table, 0]);
    }
    expect([...storage.objects.keys()].filter((key) => key.includes(mine.teacherId))).toEqual([]);
    expect(storage.objects.has(other.storageKey)).toBe(true);
    expect(await userExists(mine.user.id)).toBe(false);
    expect(await userExists(mine.studentUser.id)).toBe(true);
    expect(google.revoke).toHaveBeenCalledWith('refresh-token');
    expect(jobs.jobs.map((job) => job.name)).toContain('materials.purge-teacher-files');
    await mine.agent.get('/api/v1/auth/me').expect(401);
    await other.agent.get('/api/v1/teacher/students').expect(200);
  });

  test('Deve reter os pagamentos sem nenhum dado pessoal e expurgá-los no prazo', async () => {
    const mine = await seed();

    await mine.agent.delete(TEACHER_ACCOUNT).send(PASSWORD).expect(204);

    const retained = await dataSource.getRepository(RetainedCharge).find();
    expect(retained).toHaveLength(1);
    expect(retained[0]).toMatchObject({ amountCents: 5000, purgeAfter: '2032-01-15' });
    expect(JSON.stringify(retained)).not.toContain('Bruno');
    expect(JSON.stringify(retained)).not.toContain(mine.teacherId);
    await runJob(app, 'account.purge-retained', { scheduledFor: '2032-01-15T07:00:00Z' });
    expect(await dataSource.getRepository(RetainedCharge).count()).toBe(1);
    await runJob(app, 'account.purge-retained', { scheduledFor: '2032-01-16T07:00:00Z' });
    expect(await dataSource.getRepository(RetainedCharge).count()).toBe(0);
  });

  test('Deve manter o usuário que ainda é aluno de outro professor', async () => {
    const mine = await seed();
    const other = await createTeacher(dataSource);
    await createStudent(dataSource, { teacherId: other.id, userId: mine.user.id });

    await mine.agent.delete(TEACHER_ACCOUNT).send(PASSWORD).expect(204);

    expect(await userExists(mine.user.id)).toBe(true);
    await mine.agent.get('/api/v1/auth/me').expect(401);
  });

  test('Não deve apagar nada com a senha errada', async () => {
    const mine = await seed();

    const response = await mine.agent.delete(TEACHER_ACCOUNT).send({ password: 'wrong' });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('INVALID_PASSWORD');
    expect(await rowsOf('students', mine.teacherId)).toBe(1);
    expect(storage.objects.has(mine.storageKey)).toBe(true);
  });

  test('Não deve aceitar a exclusão de quem não é professor', async () => {
    const mine = await seed();
    await mine.studentAgent.delete(TEACHER_ACCOUNT).send(PASSWORD).expect(403);
  });
});

describe('DELETE /student/account', () => {
  test('Deve apagar o usuário e manter o registro do professor sem o vínculo', async () => {
    const mine = await seed();

    await mine.studentAgent.delete(STUDENT_ACCOUNT).send(PASSWORD).expect(204);

    expect(await userExists(mine.studentUser.id)).toBe(false);
    const [student] = await dataSource.query('SELECT name, user_id FROM students');
    expect(student).toEqual({ name: 'Bruno Lima', user_id: null });
    await mine.studentAgent.get('/api/v1/auth/me').expect(401);
    await mine.agent.get('/api/v1/teacher/students').expect(200);
  });

  test('Não deve apagar uma conta de professor por essa rota', async () => {
    const mine = await seed();

    const response = await mine.agent.delete(STUDENT_ACCOUNT).send(PASSWORD);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('TEACHER_ACCOUNT');
    expect(await userExists(mine.user.id)).toBe(true);
  });

  test('Não deve aceitar uma conta sem senha', async () => {
    const mine = await seed();
    const sql = 'UPDATE users SET password_hash = NULL WHERE id = $1';
    await dataSource.query(sql, [mine.studentUser.id]);

    const response = await mine.studentAgent.delete(STUDENT_ACCOUNT).send(PASSWORD);

    expect(response.body.code).toBe('PASSWORD_NOT_SET');
  });
});

describe('GET /me/export', () => {
  test('Deve exportar os dados do professor sem segredos nem dados de outro', async () => {
    const mine = await seed();
    const other = await seed();

    const response = await mine.agent.get(EXPORT).expect(200);

    expect(response.headers['content-disposition']).toContain('attachment');
    expect(response.body.user.email).toBe(mine.user.email);
    expect(response.body.teacher.students).toHaveLength(1);
    expect(response.body.teacher.lessonLogs[0].topic).toBe('Travel');
    const text = JSON.stringify(response.body);
    for (const secret of ['password_hash', 'token_hash', 'refresh_token', 'credentials_enc']) {
      expect(text).not.toContain(secret);
    }
    expect(text).not.toContain(other.teacherId);
    expect(text).not.toContain(other.studentUser.email);
  });

  test('Deve exportar para o aluno só o que o professor compartilha', async () => {
    const mine = await seed();
    const other = await seed();

    const response = await mine.studentAgent.get(EXPORT).expect(200);

    expect(response.body.teacher).toBeNull();
    expect(response.body.enrollments).toHaveLength(1);
    expect(response.body.enrollments[0].lessonLogItems[0].content).toBe('boarding pass');
    const text = JSON.stringify(response.body);
    expect(text).not.toContain('private note');
    expect(text).not.toContain(other.studentId);
  });

  test('Não deve exportar sem sessão', async () => {
    await request(app.getHttpServer()).get(EXPORT).expect(401);
  });
});

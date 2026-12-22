import type TestAgent from 'supertest/lib/agent';
import { CryptoService } from '../../src/common/crypto';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import type { JobName, JobPayloads } from '../../src/common/jobs';
import { eventIdOf } from '../../src/modules/calendar/domain/lesson-event';
import { CalendarConnection } from '../../src/modules/calendar/entities/calendar-connection.entity';
import {
  CalendarAuthError,
  GoogleCalendarClient,
} from '../../src/modules/calendar/google-calendar.client';
import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';
import { createLesson } from '../factories/lesson.factory';
import { API, NOW, reset, signUpTeacher } from '../scheduling/scheduling-app';
import type { SchedulingApp } from '../scheduling/scheduling-app';
import { createTestApp, runJob } from '../utils';
import { FakeGoogleCalendar } from './fake-google-calendar';

const CALENDAR = `${API}/calendar`;
const SETTINGS = 'http://localhost:3001/app/configuracoes';
const MONDAY = '2027-01-18T13:00:00Z';
const TUESDAY = '2027-01-19T13:00:00Z';

const google = new FakeGoogleCalendar();
let context: SchedulingApp;
let teacher: { teacherId: string; studentId: string; agent: TestAgent };

beforeAll(async () => {
  const jobs = new RecordingJobsService();
  const providers = [
    { provide: JobsService, useValue: jobs },
    { provide: GoogleCalendarClient, useValue: google },
  ];
  context = { ...(await createTestApp({ providers })), jobs };
});

beforeEach(async () => {
  google.reset();
  teacher = await reset(context);
});

afterAll(async () => {
  await context.app.close();
});

/** Sends the browser to Google, and returns what it brings back to the callback. */
async function startConsent(agent: TestAgent) {
  const response = await agent.get(`${CALENDAR}/connect`).expect(302);
  const state = new URL(response.headers.location ?? '').searchParams.get('state') ?? '';
  const cookies = response.headers['set-cookie'] as unknown as string[];
  const cookie = cookies.find((value) => value.startsWith('th_calendar_state=')) ?? '';
  return { state, cookie };
}

/** Where the callback redirects to. */
async function callback(agent: TestAgent, query: Record<string, string>) {
  const response = await agent.get(`${CALENDAR}/callback`).query(query).expect(302);
  return response.headers.location;
}

async function connect({ agent } = teacher) {
  const { state } = await startConsent(agent);
  expect(await callback(agent, { code: 'code', state })).toBe(`${SETTINGS}?calendar=ok`);
  context.jobs.jobs.length = 0;
}

const connections = () => context.dataSource.getRepository(CalendarConnection).find();

const lessonOf = (id: string) => context.dataSource.getRepository(Lesson).findOneByOrFail({ id });

async function schedule(body: Record<string, unknown> = {}) {
  const lesson = { studentId: teacher.studentId, startsAt: MONDAY, durationMin: 60, ...body };
  const response = await teacher.agent.post(`${API}/lessons`).send(lesson).expect(201);
  return (response.body as { id: string }).id;
}

const sync = (lessonId: string) =>
  runJob(context.app, 'calendar.sync', { lessonId, teacherId: teacher.teacherId });

/** Runs what was enqueued, including what those jobs enqueue. */
async function drain() {
  while (context.jobs.jobs.length > 0) {
    const [job] = context.jobs.jobs.splice(0, 1);
    await runJob(context.app, job!.name, job!.data as JobPayloads[JobName]);
  }
}

describe('Conexão do Google Agenda', () => {
  test('Deve guardar o token cifrado, pedir a sincronização e voltar às configurações', async () => {
    const { state } = await startConsent(teacher.agent);

    const location = await callback(teacher.agent, { code: 'code', state });

    const [connection] = await connections();
    expect(location).toBe(`${SETTINGS}?calendar=ok`);
    expect(connection).toMatchObject({
      teacherId: teacher.teacherId,
      calendarId: 'primary',
      status: 'active',
      createMeetLinks: false,
      lastError: null,
    });
    expect(connection?.refreshTokenEncrypted).not.toContain('refresh-token');
    const crypto = context.app.get(CryptoService);
    expect(crypto.decrypt(connection!.refreshTokenEncrypted)).toBe('refresh-token');
    expect(context.jobs.jobs).toEqual([
      expect.objectContaining({
        name: 'calendar.full-sync',
        data: { teacherId: teacher.teacherId },
      }),
    ]);
  });

  test.each([
    ['o professor recusa', { error: 'access_denied' }],
    ['o state não confere', { code: 'code', state: 'other' }],
  ])('Não deve conectar quando %s', async (_case, query) => {
    const { state } = await startConsent(teacher.agent);

    const location = await callback(teacher.agent, { state, ...query });

    expect(location).toBe(`${SETTINGS}?calendar=erro`);
    expect(await connections()).toEqual([]);
  });

  test.each([
    ['sem refresh token', { scopes: ['https://www.googleapis.com/auth/calendar.events'] }],
    ['sem a permissão de eventos', { refreshToken: 'refresh-token', scopes: ['openid'] }],
  ])('Não deve conectar um consentimento %s', async (_case, grant) => {
    google.grant = grant;
    const { state } = await startConsent(teacher.agent);

    const location = await callback(teacher.agent, { code: 'code', state });

    expect(location).toBe(`${SETTINGS}?calendar=erro`);
    expect(await connections()).toEqual([]);
  });

  test('Não deve aceitar o state de outro professor', async () => {
    const other = await signUpTeacher(context);
    const { state, cookie } = await startConsent(teacher.agent);

    const response = await other.agent
      .get(`${CALENDAR}/callback`)
      .set('cookie', cookie.split(';')[0] ?? '')
      .query({ code: 'code', state })
      .expect(302);

    expect(response.headers.location).toBe(`${SETTINGS}?calendar=erro`);
    expect(await connections()).toEqual([]);
  });

  test('Não deve aceitar um state expirado', async () => {
    const { state } = await startConsent(teacher.agent);
    context.clock.set('2027-01-15T12:11:00Z');

    const location = await callback(teacher.agent, { code: 'code', state });

    expect(location).toBe(`${SETTINGS}?calendar=erro`);
  });

  test('Deve informar o estado e ligar o Google Meet', async () => {
    const before = await teacher.agent.get(CALENDAR).expect(200);
    await connect();

    const updated = await teacher.agent.patch(CALENDAR).send({ createMeetLinks: true });

    expect(before.body).toEqual({ connected: false, status: null, createMeetLinks: false });
    expect(updated.body).toEqual({ connected: true, status: 'active', createMeetLinks: true });
    expect(context.jobs.jobs.map((job) => job.name)).toEqual(['calendar.full-sync']);
  });

  test('Não deve aceitar um createMeetLinks que não é booleano', async () => {
    await connect();

    const response = await teacher.agent.patch(CALENDAR).send({ createMeetLinks: 'yes' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Não deve mostrar nem alterar a conexão de outro professor', async () => {
    await connect();
    const other = await signUpTeacher(context);

    const read = await other.agent.get(CALENDAR).expect(200);
    const patched = await other.agent.patch(CALENDAR).send({ createMeetLinks: true }).expect(404);
    const deleted = await other.agent.delete(CALENDAR).expect(404);

    expect(read.body).toEqual({ connected: false, status: null, createMeetLinks: false });
    expect([patched.body.code, deleted.body.code]).toEqual(['NOT_FOUND', 'NOT_FOUND']);
    expect(await connections()).toEqual([
      expect.objectContaining({ teacherId: teacher.teacherId, createMeetLinks: false }),
    ]);
    expect(google.revoked).toEqual([]);
  });

  test.each([
    ['o Google revoga o token', null, ['refresh-token']],
    ['a revogação falha', new Error('offline'), []],
  ])('Deve desconectar quando %s, mantendo os eventos', async (_case, failure, revoked) => {
    await connect();
    await sync(await schedule());
    google.failure = failure;

    await teacher.agent.delete(CALENDAR).expect(204);

    expect(google.revoked).toEqual(revoked);
    expect(google.events.size).toBe(1);
    expect(await connections()).toEqual([]);
  });
});

describe('Sincronização das aulas', () => {
  test('Deve pedir a sincronização de uma aula agendada, uma por aula', async () => {
    const lessonId = await schedule();

    expect(context.jobs.jobs).toEqual([
      {
        name: 'calendar.sync',
        data: { lessonId, teacherId: teacher.teacherId },
        options: expect.objectContaining({ singletonKey: lessonId, tx: expect.anything() }),
      },
    ]);
  });

  test('Deve criar um só evento mesmo com o job repetido', async () => {
    await connect();
    const lessonId = await schedule();

    await sync(lessonId);
    await sync(lessonId);

    expect([...google.events.values()]).toEqual([
      {
        id: eventIdOf(lessonId),
        summary: 'Aula — Bruno Lima',
        description: 'Área do aluno: http://localhost:3001/aluno',
        startsAt: new Date(MONDAY),
        endsAt: new Date('2027-01-18T14:00:00Z'),
        withMeet: false,
      },
    ]);
    expect(google.accesses[0]).toEqual({ refreshToken: 'refresh-token', calendarId: 'primary' });
    expect(await lessonOf(lessonId)).toMatchObject({
      calendarEventId: eventIdOf(lessonId),
      meetingUrl: null,
      editedAt: null,
    });
  });

  test('Deve atualizar o evento de uma aula remarcada', async () => {
    await connect();
    const lessonId = await schedule();
    await drain();

    await teacher.agent.patch(`${API}/lessons/${lessonId}`).send({ startsAt: TUESDAY }).expect(200);
    await drain();

    expect(google.events.size).toBe(1);
    expect(google.events.get(eventIdOf(lessonId))?.startsAt).toEqual(new Date(TUESDAY));
  });

  test('Deve apagar o evento de uma aula cancelada', async () => {
    await connect();
    const lessonId = await schedule();
    await drain();
    await context.dataSource.getRepository(Lesson).update(lessonId, { status: 'canceled' });

    await sync(lessonId);

    expect(google.events.size).toBe(0);
    expect((await lessonOf(lessonId)).calendarEventId).toBeNull();
  });

  test('Deve apagar o evento de uma aula que deixou de existir', async () => {
    await connect();
    const lessonId = await schedule();
    await drain();
    await context.dataSource.getRepository(Lesson).delete(lessonId);

    await sync(lessonId);

    expect(google.events.size).toBe(0);
  });

  test.each(['completed', 'no_show'] as const)(
    'Deve manter o evento de uma aula %s',
    async (status) => {
      await connect();
      const lessonId = await schedule();
      await drain();
      await context.dataSource.getRepository(Lesson).update(lessonId, { status });

      await sync(lessonId);

      expect(google.events.size).toBe(1);
    },
  );

  test.each([
    ['salvar o link do Meet numa aula sem link', undefined, null],
    ['manter o link que a aula já tem', 'https://zoom.test/1', 'https://zoom.test/1'],
  ])('Deve %s', async (_case, meetingUrl, kept) => {
    await connect();
    await teacher.agent.patch(CALENDAR).send({ createMeetLinks: true }).expect(200);
    const lessonId = await schedule({ meetingUrl });

    await sync(lessonId);

    const expected = kept ?? `https://meet.google.test/${eventIdOf(lessonId)}`;
    expect((await lessonOf(lessonId)).meetingUrl).toBe(expected);
  });

  test('Não deve sincronizar sem conexão', async () => {
    const lessonId = await schedule();

    await drain();

    expect(google.accesses).toEqual([]);
    expect((await lessonOf(lessonId)).calendarEventId).toBeNull();
  });

  test('Deve marcar a conexão como quebrada e parar quando o Google recusa', async () => {
    await connect();
    const lessonId = await schedule();
    google.failure = new CalendarAuthError('invalid_grant');

    await sync(lessonId);
    google.failure = null;
    await sync(lessonId);

    const read = await teacher.agent.get(CALENDAR).expect(200);
    expect(read.body).toEqual({ connected: true, status: 'broken', createMeetLinks: false });
    expect(await connections()).toEqual([expect.objectContaining({ lastError: 'invalid_grant' })]);
    expect(google.accesses).toEqual([]);
  });

  test('Deve voltar a sincronizar depois de reconectar', async () => {
    await connect();
    await teacher.agent.patch(CALENDAR).send({ createMeetLinks: true }).expect(200);
    google.failure = new CalendarAuthError('invalid_grant');
    await sync(await schedule());
    google.failure = null;

    await connect();

    expect(await connections()).toEqual([
      expect.objectContaining({ status: 'active', lastError: null, createMeetLinks: true }),
    ]);
  });

  test('Deve deixar outra falha para a fila repetir', async () => {
    await connect();
    const lessonId = await schedule();
    google.failure = new Error('HTTP 500');

    await expect(sync(lessonId)).rejects.toThrow('HTTP 500');

    expect(await connections()).toEqual([expect.objectContaining({ status: 'active' })]);
  });

  test('Deve sincronizar as aulas agendadas das próximas 8 semanas ao conectar', async () => {
    const owner = { teacherId: teacher.teacherId, studentId: teacher.studentId };
    const add = (startsAt: string, status: Lesson['status'] = 'scheduled') =>
      createLesson(context.dataSource, { ...owner, startsAt: new Date(startsAt), status });
    const soon = await add(MONDAY);
    await add('2027-01-14T13:00:00Z');
    await add('2027-03-13T13:00:00Z');
    await add(TUESDAY, 'canceled');
    context.clock.set(NOW);
    const { state } = await startConsent(teacher.agent);
    await callback(teacher.agent, { code: 'code', state });

    await drain();

    expect([...google.events.keys()]).toEqual([eventIdOf(soon.id)]);
  });

  test('Não deve usar a agenda nem a aula de outro professor', async () => {
    await connect();
    const lessonId = await schedule();
    await drain();
    const other = await signUpTeacher(context);
    await connect(other);

    await runJob(context.app, 'calendar.full-sync', { teacherId: other.teacherId });
    await drain();

    expect([...google.events.keys()]).toEqual([eventIdOf(lessonId)]);
    expect(google.accesses).toHaveLength(1);
  });
});

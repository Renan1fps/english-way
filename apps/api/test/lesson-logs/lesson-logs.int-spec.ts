import type TestAgent from 'supertest/lib/agent';
import { ContractsService } from '../../src/modules/contracts';
import { LessonsService } from '../../src/modules/scheduling';
import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';
import { createLesson } from '../factories/lesson.factory';
import { createStudent } from '../factories/student.factory';
import { createUser } from '../factories/user.factory';
import { createSchedulingApp, reset, signUpTeacher } from '../scheduling/scheduling-app';
import type { SchedulingApp } from '../scheduling/scheduling-app';
import { signIn, truncateAll } from '../utils';

const TEACHER = '/api/v1/teacher';
const STUDENT = '/api/v1/student/enrollments';
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
// NOW is Friday 2027-01-15 12:00Z.
const LAST_WEEK = '2027-01-04T13:00:00Z';
const THIS_WEEK = '2027-01-11T13:00:00Z';
const NEXT_WEEK = '2027-01-18T13:00:00Z';
const SECRETS = ['SECRET-NOTE', 'SECRET-WORD', 'SECRET-HOMEWORK'];

let context: SchedulingApp;
let agent: TestAgent;
let teacherId: string;
let studentId: string;

beforeAll(async () => {
  context = await createSchedulingApp();
});

beforeEach(async () => {
  ({ teacherId, studentId, agent } = await reset(context));
});

afterAll(async () => {
  await truncateAll();
  await context.app.close();
});

const lessonAt = async (startsAt: string, overrides: Partial<Lesson> = {}) => {
  const lesson = { teacherId, studentId, startsAt: new Date(startsAt), ...overrides };
  return (await createLesson(context.dataSource, lesson)).id;
};

const word = (content: string, extra: object = {}) => ({ kind: 'vocabulary', content, ...extra });

const putLog = (lessonId: string, body: object = {}, client = agent) =>
  client.put(`${TEACHER}/lessons/${lessonId}/log`).send({ items: [], ...body });

const teacherGet = (path: string, client = agent) => client.get(`${TEACHER}${path}`);

/** The student of the roster, signed in. */
async function signInStudent(): Promise<TestAgent> {
  const user = await createUser(context.dataSource);
  await context.dataSource.query('UPDATE students SET user_id = $1 WHERE id = $2', [
    user.id,
    studentId,
  ]);
  return signIn(context.app, user.email);
}

/** A pack contract with its credits bought. */
async function createPack(lessonsPerPack: number): Promise<string> {
  const contract = { type: 'pack', priceCents: 50000, lessonsPerPack, startsOn: '2027-01-01' };
  const created = await agent.post(`${TEACHER}/students/${studentId}/contracts`).send(contract);
  const purchase = { contractId: created.body.id as string, purchasedOn: '2027-01-01' };
  await context.app.get(ContractsService).recordPackPurchase(teacherId, purchase);
  return purchase.contractId;
}

const balance = async () =>
  (await context.app.get(ContractsService).getBalance(teacherId, studentId)).balance;

const statusOf = async (id: string) =>
  (await context.dataSource.getRepository(Lesson).findOneByOrFail({ id })).status;

const count = async (table: 'lesson_logs' | 'log_items') => {
  const [row] = await context.dataSource.query(`SELECT count(*)::int AS total FROM ${table}`);
  return row.total as number;
};

describe('PUT /teacher/lessons/:id/log', () => {
  test('Deve manter um só registro e substituir os itens ao gravar duas vezes', async () => {
    const lessonId = await lessonAt(THIS_WEEK);
    const first = { topic: 'Travel', items: [word('gate'), word('boarding')] };
    await putLog(lessonId, first).expect(200);
    const second = {
      topic: ' Airports ',
      notesPrivate: 'Shy today',
      items: [{ kind: 'error', content: 'he go', correction: 'he goes' }, word('luggage')],
    };
    const response = await putLog(lessonId, second).expect(200);
    expect(response.body).toMatchObject({
      lessonId,
      topic: 'Airports',
      homework: null,
      homeworkShared: true,
      notesPrivate: 'Shy today',
      items: [
        { kind: 'error', content: 'he go', correction: 'he goes', shared: true },
        { kind: 'vocabulary', content: 'luggage', correction: null, shared: true },
      ],
    });
    expect(await count('lesson_logs')).toBe(1);
    expect(await count('log_items')).toBe(2);
    const read = await teacherGet(`/lessons/${lessonId}/log`).expect(200);
    expect(response.body).toEqual({ ...read.body, warnings: [] });
  });

  test('Deve marcar a aula como editada, para a regeneração não a apagar', async () => {
    const lessonId = await lessonAt('2027-01-15T14:00:00Z');
    await putLog(lessonId).expect(200);
    const lesson = await context.dataSource.getRepository(Lesson).findOneByOrFail({ id: lessonId });
    expect(lesson.editedAt).toEqual(context.clock.now());
    // It has not happened yet.
    expect(lesson.status).toBe('scheduled');
  });

  test('Deve concluir a aula que já terminou, consumindo um crédito uma só vez', async () => {
    const lessonId = await lessonAt(THIS_WEEK, { contractId: await createPack(2) });
    const first = await putLog(lessonId).expect(200);
    const second = await putLog(lessonId, { topic: 'Travel' }).expect(200);
    expect([first.body.warnings, second.body.warnings]).toEqual([[], []]);
    expect(await statusOf(lessonId)).toBe('completed');
    expect(await balance()).toBe(1);
  });

  test('Deve concluir e avisar quando o pacote não tem créditos', async () => {
    const contractId = await createPack(1);
    await putLog(await lessonAt(LAST_WEEK, { contractId })).expect(200);
    const lessonId = await lessonAt(THIS_WEEK, { contractId });
    const response = await putLog(lessonId).expect(200);
    expect(response.body.warnings).toEqual(['NO_CREDITS']);
    expect(await statusOf(lessonId)).toBe('completed');
    expect(await count('lesson_logs')).toBe(2);
  });

  test('Não deve concluir uma aula em andamento', async () => {
    const lessonId = await lessonAt('2027-01-15T11:30:00Z');
    await putLog(lessonId).expect(200);
    expect(await statusOf(lessonId)).toBe('scheduled');
  });

  test('Não deve alterar o status de uma falta', async () => {
    const lessonId = await lessonAt(THIS_WEEK, { status: 'no_show' });
    await putLog(lessonId).expect(200);
    expect(await statusOf(lessonId)).toBe('no_show');
  });

  test('Não deve gravar o registro quando a aula não pode ser concluída', async () => {
    const lessonId = await lessonAt(THIS_WEEK);
    const complete = jest.spyOn(context.app.get(LessonsService), 'complete');
    complete.mockRejectedValueOnce(new Error('boom'));
    await putLog(lessonId, { items: [word('gate')] }).expect(500);
    complete.mockRestore();
    expect(await count('lesson_logs')).toBe(0);
    expect(await count('log_items')).toBe(0);
  });

  test('Deve gravar muitos registros ao mesmo tempo sem travar o pool', async () => {
    const contractId = await createPack(20);
    const ids: string[] = [];
    for (let day = 1; day <= 24; day += 1) {
      const startsAt = `2026-12-${String(day).padStart(2, '0')}T13:00:00Z`;
      ids.push(await lessonAt(startsAt, { contractId }));
    }
    const repeated = Array<string>(12).fill(ids[0]!);
    const responses = await Promise.all([...ids, ...repeated].map((id) => putLog(id)));
    expect(responses.map((response) => response.status)).toEqual(responses.map(() => 200));
    const warned = responses.filter((response) => response.body.warnings.length > 0);
    expect(warned).toHaveLength(4);
    expect(await balance()).toBe(0);
    expect(await count('lesson_logs')).toBe(24);
  }, 30_000);

  test.each([
    ['uma aula cancelada', THIS_WEEK, { status: 'canceled' as const }],
    ['uma aula a mais de 2 horas', '2027-01-15T14:01:00Z', {}],
  ])('Não deve registrar %s', async (_case, startsAt, overrides) => {
    const lessonId = await lessonAt(startsAt, overrides);
    const response = await putLog(lessonId).expect(409);
    expect(response.body.code).toBe('LESSON_NOT_LOGGABLE');
    const lesson = await context.dataSource.getRepository(Lesson).findOneByOrFail({ id: lessonId });
    expect(lesson.editedAt).toBeNull();
  });

  test.each([
    ['sem itens', { items: undefined }, 'items'],
    ['com item de tipo desconhecido', { items: [{ kind: 'x', content: 'a' }] }, 'items.0.kind'],
    ['com item vazio', { items: [word('  ')] }, 'items.0.content'],
  ])('Não deve aceitar um registro %s', async (_case, body, field) => {
    const response = await putLog(await lessonAt(THIS_WEEK), body).expect(400);
    expect(response.body.errors.map((error: { field: string }) => error.field)).toContain(field);
  });

  test('Não deve devolver um registro que não existe', async () => {
    const response = await teacherGet(`/lessons/${await lessonAt(THIS_WEEK)}/log`).expect(404);
    expect(response.body.code).toBe('LESSON_LOG_NOT_FOUND');
  });
});

describe('Linha do tempo e resumo do aluno', () => {
  test('Deve paginar as aulas da mais recente à mais antiga', async () => {
    const start = Date.parse('2026-06-01T13:00:00Z');
    for (let day = 0; day < 21; day += 1) {
      await lessonAt(new Date(start + day * 86_400_000).toISOString());
    }
    const logged = await lessonAt(THIS_WEEK);
    await putLog(logged, { topic: 'Travel', items: [word('gate')] }).expect(200);
    const first = await teacherGet(`/students/${studentId}/timeline`).expect(200);
    expect(first.body.items).toHaveLength(20);
    expect(first.body.items[0]).toMatchObject({
      lessonId: logged,
      status: 'completed',
      log: { topic: 'Travel', homework: null, vocabularyCount: 1, errorCount: 0 },
    });
    const next = await teacherGet(`/students/${studentId}/timeline`)
      .query({ cursor: first.body.nextCursor })
      .expect(200);
    expect(next.body.items).toHaveLength(2);
    expect(next.body.nextCursor).toBeNull();
    const all = [...first.body.items, ...next.body.items].map((entry) => entry.lessonId);
    expect(new Set(all).size).toBe(22);
  });

  test('Não deve aceitar um cursor inválido', async () => {
    const response = await teacherGet(`/students/${studentId}/timeline?cursor=abc`).expect(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Deve resumir presença, vocabulário, erros, contrato e datas', async () => {
    const contract = { type: 'pack', priceCents: 50000, lessonsPerPack: 4, startsOn: '2027-01-01' };
    const created = await agent.post(`${TEACHER}/students/${studentId}/contracts`).send(contract);
    const done = await lessonAt(LAST_WEEK, { status: 'completed' });
    const missed = await lessonAt(THIS_WEEK, { status: 'no_show' });
    await lessonAt(NEXT_WEEK);
    const mistake = { kind: 'error', content: 'he go' };
    await putLog(done, { items: [word('gate'), mistake] }).expect(200);
    await putLog(missed, { items: [word('Gate', { shared: false }), mistake] }).expect(200);
    const response = await teacherGet(`/students/${studentId}/summary`).expect(200);
    expect(response.body).toEqual({
      cefrLevel: null,
      goals: null,
      activeContract: {
        id: created.body.id,
        type: 'pack',
        priceCents: 50000,
        lessonsPerPack: 4,
        startsOn: '2027-01-01',
        endsOn: null,
      },
      attendanceRate90d: 0.5,
      lessonsCompleted: 1,
      vocabularyCount: 1,
      recurringErrors: [{ content: 'he go', correction: null, count: 2 }],
      lastLessonAt: '2027-01-11T13:00:00.000Z',
      nextLessonAt: '2027-01-18T13:00:00.000Z',
      creditBalance: 0,
    });
  });

  test('Não deve revelar aulas nem alunos de outro professor', async () => {
    const lessonId = await lessonAt(THIS_WEEK);
    await putLog(lessonId).expect(200);
    const { agent: other } = await signUpTeacher(context);
    const responses = [
      await putLog(lessonId, {}, other),
      await teacherGet(`/lessons/${lessonId}/log`, other),
      await teacherGet(`/students/${studentId}/timeline`, other),
      await teacherGet(`/students/${studentId}/summary`, other),
      await putLog(MISSING_ID),
    ];
    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
  });
});

describe('Área do aluno', () => {
  let student: TestAgent;
  let older: string;
  let recent: string;
  let upcoming: string;

  beforeEach(async () => {
    student = await signInStudent();
    older = await lessonAt(LAST_WEEK, { status: 'completed' });
    recent = await lessonAt(THIS_WEEK, { status: 'completed' });
    upcoming = await lessonAt(NEXT_WEEK);
    await putLog(older, {
      topic: 'Travel',
      homework: 'Page 10',
      items: [word('Gate', { correction: 'old' }), word('luggage')],
    }).expect(200);
    await putLog(recent, {
      topic: 'Airports',
      homework: 'SECRET-HOMEWORK',
      homeworkShared: false,
      notesPrivate: 'SECRET-NOTE',
      notesShared: 'Well done',
      items: [word('gate', { correction: 'new' }), word('SECRET-WORD', { shared: false })],
    }).expect(200);
  });

  const get = (path: string, sid = studentId) => student.get(`${STUDENT}/${sid}${path}`);

  const paths = () => [
    '/lessons?scope=past',
    '/lessons?scope=upcoming',
    `/lessons/${recent}`,
    '/vocabulary',
    '/homework',
    '/progress',
    '/overview',
  ];

  test('Não deve revelar notas privadas nem o que não foi compartilhado', async () => {
    for (const path of paths()) {
      const response = await get(path).expect(200);
      const json = JSON.stringify(response.body);
      for (const secret of [...SECRETS, 'notesPrivate']) expect(json).not.toContain(secret);
    }
  });

  test('Deve separar as aulas futuras das passadas e mostrar o registro compartilhado', async () => {
    const past = await get('/lessons?scope=past').expect(200);
    expect(past.body.items.map((lesson: { id: string }) => lesson.id)).toEqual([recent, older]);
    const future = await get('/lessons?scope=upcoming').expect(200);
    expect(future.body.items.map((lesson: { id: string }) => lesson.id)).toEqual([upcoming]);
    const detail = await get(`/lessons/${recent}`).expect(200);
    expect(detail.body.log).toEqual({
      topic: 'Airports',
      homework: null,
      notesShared: 'Well done',
      items: [{ kind: 'vocabulary', content: 'gate', correction: 'new' }],
    });
    expect((await get(`/lessons/${upcoming}`)).body.log).toBeNull();
  });

  test('Deve listar cada palavra uma vez, a mais recente, e buscar por parte dela', async () => {
    const all = await get('/vocabulary').expect(200);
    expect(all.body).toMatchObject({
      items: [
        { content: 'gate', correction: 'new', lessonId: recent },
        { content: 'luggage', lessonId: older },
      ],
      nextCursor: null,
    });
    const found = await get('/vocabulary?q=LUG').expect(200);
    expect(found.body.items).toHaveLength(1);
    expect((await get('/vocabulary?q=old')).body.items).toEqual([]);
  });

  test('Deve listar só a lição de casa compartilhada', async () => {
    const response = await get('/homework').expect(200);
    expect(response.body).toEqual([
      { lessonId: older, lessonStartsAt: '2027-01-04T13:00:00.000Z', homework: 'Page 10' },
    ]);
  });

  test('Deve mostrar o progresso sem a nota da avaliação', async () => {
    const level = { cefrLevel: 'B1', assessedOn: '2027-01-10', note: 'SECRET-NOTE' };
    await agent.post(`${TEACHER}/students/${studentId}/levels`).send(level).expect(201);
    const response = await get('/progress').expect(200);
    expect(response.body).toMatchObject({
      levelHistory: [{ cefrLevel: 'B1', assessedOn: '2027-01-10', note: null }],
      attendanceRate: 1,
      lessonsCompleted: 2,
      vocabularyCount: 2,
      vocabularyByMonth: [{ month: '2027-01', count: 2 }],
    });
  });

  test('Deve resumir o início com as próximas aulas e o último registro', async () => {
    const response = await get('/overview').expect(200);
    expect(response.body).toEqual({
      nextLessons: [
        {
          id: upcoming,
          startsAt: '2027-01-18T13:00:00.000Z',
          durationMin: 60,
          status: 'scheduled',
          isMakeup: false,
          meetingUrl: null,
        },
      ],
      creditBalance: 0,
      openMakeups: 0,
      amountDueCents: 0,
      lastLessonSummary: {
        lessonId: recent,
        startsAt: '2027-01-11T13:00:00.000Z',
        topic: 'Airports',
        homework: null,
        notesShared: 'Well done',
      },
    });
  });

  test('Deve somar ao início as cobranças em aberto e as reposições válidas', async () => {
    const oneOff = { studentId, amountCents: 5000, dueOn: '2027-01-30', description: 'Material' };
    const open = () => agent.post(`${TEACHER}/charges`).send(oneOff).expect(201);
    const [, paid, canceled] = [await open(), await open(), await open()];
    await agent.post(`${TEACHER}/charges/${paid!.body.id}/mark-paid`).send({}).expect(200);
    await agent.post(`${TEACHER}/charges/${canceled!.body.id}/cancel`).expect(200);
    const colleague = await createStudent(context.dataSource, { teacherId });
    await agent.post(`${TEACHER}/charges`).send({ ...oneOff, studentId: colleague.id });
    const makeup = { expiresAt: '2027-01-16T12:00:00Z' };
    await agent.post(`${TEACHER}/students/${studentId}/makeups`).send(makeup).expect(201);
    await agent.post(`${TEACHER}/students/${colleague.id}/makeups`).send(makeup).expect(201);
    const response = await get('/overview').expect(200);
    expect(response.body).toMatchObject({ amountDueCents: 5000, openMakeups: 1 });
    context.clock.set('2027-01-16T12:00:00Z');
    const later = await get('/overview').expect(200);
    expect(later.body).toMatchObject({ amountDueCents: 5000, openMakeups: 0 });
  });

  test('Não deve revelar a matrícula nem as aulas de outra pessoa', async () => {
    const colleague = await createStudent(context.dataSource, { teacherId });
    const foreignLesson = await lessonAt('2027-01-12T13:00:00Z', { studentId: colleague.id });
    for (const path of paths()) {
      const response = await get(path, colleague.id).expect(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
    for (const id of [foreignLesson, MISSING_ID]) await get(`/lessons/${id}`).expect(404);
    await agent.get(`${STUDENT}/${studentId}/overview`).expect(404);
  });
});

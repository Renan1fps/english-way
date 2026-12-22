import { ContractsService } from '../../src/modules/contracts';
import { LessonHooks } from '../../src/modules/scheduling';
import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';
import { MakeupCredit } from '../../src/modules/scheduling/entities/makeup-credit.entity';
import { createStudent } from '../factories/student.factory';
import { MONDAY, NEXT_MONDAY, signInStudent, setUp, TUESDAY_9H } from './makeups-app';
import { API, createSchedulingApp, signUpTeacher } from './scheduling-app';
import type { SchedulingApp } from './scheduling-app';

const LATE = '2027-01-17T13:00:01Z'; // one second inside the 24 hours before MONDAY

let context: SchedulingApp;
let world: Awaited<ReturnType<typeof setUp>>;
const canceled: string[] = [];

beforeAll(async () => {
  context = await createSchedulingApp();
  context.app.get(LessonHooks).register({
    onCanceled: (lesson) => {
      canceled.push(lesson.id);
    },
  });
});

beforeEach(async () => {
  world = await setUp(context);
  canceled.length = 0;
});

afterAll(async () => {
  await context.app.close();
});

const lessonRow = (id: string) => context.dataSource.getRepository(Lesson).findOneByOrFail({ id });
const credits = () => context.dataSource.getRepository(MakeupCredit).find();

describe('Cancelamento', () => {
  test('Deve dar uma reposição ao aluno que cancela dentro do prazo', async () => {
    const lessonId = await world.createLesson();

    const response = await world.studentCancel(lessonId, { reason: '  Viagem  ' });

    expect(response.status).toBe(200);
    expect(response.body.lesson).toMatchObject({ id: lessonId, status: 'canceled' });
    expect(response.body.outcome).toEqual({
      kind: 'on_time',
      countsAsGiven: false,
      makeupGranted: true,
      makeupReturned: false,
      makeupExpiresAt: '2027-02-17T13:00:00.000Z',
      message: 'Cancelamento dentro do prazo: você ganhou 1 reposição válida até 17/02.',
    });
    expect(await lessonRow(lessonId)).toMatchObject({
      canceledBy: 'student',
      canceledAt: new Date('2027-01-15T12:00:00Z'),
      cancelReason: 'Viagem',
      countsAsGiven: false,
    });
    expect(await credits()).toEqual([
      expect.objectContaining({
        sourceLessonId: lessonId,
        grantedBy: 'policy',
        monthKey: '2027-01',
        usedByLessonId: null,
      }),
    ]);
    expect(canceled).toEqual([lessonId]);
  });

  test('Deve contar como dada e consumir o pacote no cancelamento tardio', async () => {
    const contractId = await world.createPack();
    const lessonId = await world.createLesson({ contractId });
    context.clock.set(LATE);

    const response = await world.studentCancel(lessonId);

    expect(response.body.outcome).toMatchObject({
      kind: 'late',
      countsAsGiven: true,
      makeupGranted: false,
      message: 'Cancelamento fora do prazo: a aula conta como dada.',
    });
    expect((await lessonRow(lessonId)).countsAsGiven).toBe(true);
    expect(await world.balance()).toBe(1);
    expect(await credits()).toEqual([]);
  });

  test('Não deve consumir o pacote quando o atraso não conta como aula dada', async () => {
    await world.savePolicy({ lateCancelCountsAsGiven: false });
    const lessonId = await world.createLesson({ contractId: await world.createPack() });
    context.clock.set(LATE);

    const response = await world.studentCancel(lessonId);

    expect(response.body.outcome).toMatchObject({ kind: 'late', countsAsGiven: false });
    expect(await world.balance()).toBe(2);
  });

  test('Deve cancelar tardiamente mesmo sem créditos no pacote', async () => {
    const contractId = await world.createContract({
      type: 'pack',
      priceCents: 80000,
      lessonsPerPack: 2,
    });
    const lessonId = await world.createLesson({ contractId });
    context.clock.set(LATE);

    await world.studentCancel(lessonId).expect(200);

    expect((await lessonRow(lessonId)).status).toBe('canceled');
  });

  test('Deve dar reposição e devolver o crédito quando o professor cancela tarde', async () => {
    await world.savePolicy({ makeupsPerMonth: 0 });
    const contractId = await world.createPack();
    const lessonId = await world.createLesson({ contractId });
    const input = { studentId: world.studentId, contractId, lessonId, at: new Date(MONDAY) };
    await context.app.get(ContractsService).consumeCredit(world.teacherId, input);
    context.clock.set(LATE);

    const response = await world.cancel(lessonId);

    expect(response.body.outcome).toMatchObject({
      kind: 'on_time',
      makeupGranted: true,
      message: 'Aula cancelada: o aluno ganhou 1 reposição válida até 17/02.',
    });
    expect(await credits()).toEqual([expect.objectContaining({ grantedBy: 'teacher_cancel' })]);
    expect((await lessonRow(lessonId)).canceledBy).toBe('teacher');
    expect(await world.balance()).toBe(2);
  });

  test('Não deve dar reposição além do limite do mês, que é contado pela data da aula', async () => {
    const first = await world.createLesson();
    const second = await world.createLesson({ startsAt: NEXT_MONDAY });
    const february = await world.createLesson({ startsAt: '2027-02-01T13:00:00.000Z' });
    await world.studentCancel(first).expect(200);

    const exhausted = await world.studentCancel(second);
    const nextMonth = await world.studentCancel(february);

    expect(exhausted.body.outcome).toMatchObject({
      makeupGranted: false,
      message: 'Cancelamento dentro do prazo: o limite de reposições deste mês já foi atingido.',
    });
    expect(nextMonth.body.outcome.makeupGranted).toBe(true);
    expect(await credits()).toHaveLength(2);
  });

  test('Não deve passar do limite do mês com dois cancelamentos ao mesmo tempo', async () => {
    const first = await world.createLesson();
    const second = await world.createLesson({ startsAt: NEXT_MONDAY });

    await Promise.all([world.studentCancel(first), world.studentCancel(second)]);

    expect(await credits()).toHaveLength(1);
  });

  test('Não deve cancelar a mesma aula duas vezes nem gerar outra reposição', async () => {
    await world.savePolicy({ makeupsPerMonth: 5 });
    const lessonId = await world.createLesson();

    const [a, b] = await Promise.all([world.cancel(lessonId), world.studentCancel(lessonId)]);
    const again = await world.cancel(lessonId);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('LESSON_NOT_CANCELABLE');
    expect(await credits()).toHaveLength(1);
  });

  test('Não deve deixar o aluno cancelar uma aula que já começou', async () => {
    await world.savePolicy({ lateCancelCountsAsGiven: false });
    const lessonId = await world.createLesson();
    context.clock.set(MONDAY);

    const response = await world.studentCancel(lessonId);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('LESSON_NOT_CANCELABLE');
    expect((await lessonRow(lessonId)).status).toBe('scheduled');
    await world.cancel(lessonId).expect(200);
  });

  test('Não deve aceitar um motivo longo demais', async () => {
    const lessonId = await world.createLesson();

    const response = await world.cancel(lessonId, { reason: 'a'.repeat(501) });

    expect(response.body.code).toBe('VALIDATION_FAILED');
  });
});

describe('Presença', () => {
  const attend = (lessonId: string, action: 'complete' | 'no-show') =>
    world.agent.post(`${API}/lessons/${lessonId}/${action}`);

  test.each([
    ['complete', 'completed'],
    ['no-show', 'no_show'],
  ] as const)('Deve registrar %s e consumir um crédito do pacote', async (action, status) => {
    const lessonId = await world.createLesson({ contractId: await world.createPack() });

    const response = await attend(lessonId, action);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ lesson: { id: lessonId, status }, warnings: [] });
    expect((await lessonRow(lessonId)).countsAsGiven).toBe(true);
    expect(await world.balance()).toBe(1);
  });

  test('Deve concluir a aula e avisar quando não há créditos', async () => {
    const contractId = await world.createPack(1);
    await attend(await world.createLesson({ contractId }), 'complete').expect(200);
    const lessonId = await world.createLesson({ contractId, startsAt: NEXT_MONDAY });

    const response = await attend(lessonId, 'complete');

    expect(response.body).toMatchObject({
      lesson: { status: 'completed' },
      warnings: ['NO_CREDITS'],
    });
  });

  test('Deve confirmar muitas aulas de pacote ao mesmo tempo', async () => {
    const contractId = await world.createPack(12);
    const ids: string[] = [];
    for (let day = 1; day <= 12; day += 1) {
      const startsAt = `2027-02-${String(day).padStart(2, '0')}T13:00:00Z`;
      ids.push(await world.createLesson({ contractId, startsAt }));
    }

    const responses = await Promise.all(ids.map((id) => attend(id, 'complete')));

    expect(responses.map((response) => response.status)).toEqual(ids.map(() => 200));
    expect(await world.balance()).toBe(0);
  }, 20_000);

  test('Deve concluir uma aula sem contrato sem avisos', async () => {
    const response = await attend(await world.createLesson(), 'complete');

    expect(response.body.warnings).toEqual([]);
  });

  test('Não deve registrar presença nem cancelar uma aula já concluída', async () => {
    const lessonId = await world.createLesson({ contractId: await world.createPack() });
    await attend(lessonId, 'complete').expect(200);

    const repeated = await attend(lessonId, 'no-show');
    const cancelAfter = await world.cancel(lessonId);

    expect(repeated.body.code).toBe('LESSON_NOT_SCHEDULED');
    expect(cancelAfter.body.code).toBe('LESSON_NOT_CANCELABLE');
    expect(await world.balance()).toBe(1);
  });

  test('Deve listar as aulas encerradas que esperam confirmação', async () => {
    const ended = await world.createLesson();
    const done = await world.createLesson({ startsAt: TUESDAY_9H });
    await world.createLesson({ startsAt: NEXT_MONDAY });
    await attend(done, 'complete').expect(200);
    const pending = () => world.agent.get(`${API}/lessons/pending-confirmation`);

    context.clock.set('2027-01-18T13:59:59Z');
    expect((await pending()).body).toEqual([]);
    context.clock.set('2027-01-19T15:00:00Z');

    expect((await pending()).body).toEqual([
      expect.objectContaining({ id: ended, studentName: 'Bruno Lima' }),
    ]);
  });
});

describe('Isolamento', () => {
  test('Não deve deixar o aluno cancelar a aula de outro aluno', async () => {
    const other = await createStudent(context.dataSource, { teacherId: world.teacherId });
    const lessonId = await world.createLesson({ studentId: other.id });

    const response = await world.studentCancel(lessonId);

    expect(response.status).toBe(404);
    expect((await lessonRow(lessonId)).status).toBe('scheduled');
  });

  test('Não deve deixar outro usuário usar a matrícula do aluno', async () => {
    const lessonId = await world.createLesson();
    const other = await createStudent(context.dataSource, { teacherId: world.teacherId });
    const intruder = await signInStudent(context, other.id);
    const { base } = world.student;

    const responses = await Promise.all([
      intruder.agent.post(`${base}/lessons/${lessonId}/cancel`),
      intruder.agent.get(`${base}/makeups`),
      intruder.agent.get(`${base}/makeup-slots`).query({ from: '2027-01-18', to: '2027-01-19' }),
      intruder.agent.post(`${base}/makeups`).send({ startsAt: TUESDAY_9H }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404, 404]);
  });

  test.each(['cancel', 'complete', 'no-show'])(
    'Não deve deixar outro professor usar %s na aula',
    async (action) => {
      const lessonId = await world.createLesson();
      const intruder = await signUpTeacher(context);

      const response = await intruder.agent.post(`${API}/lessons/${lessonId}/${action}`);

      expect(response.status).toBe(404);
      expect((await lessonRow(lessonId)).status).toBe('scheduled');
    },
  );

  test('Não deve mostrar as aulas pendentes de outro professor', async () => {
    await world.createLesson();
    const intruder = await signUpTeacher(context);
    context.clock.set('2027-01-19T15:00:00Z');

    const response = await intruder.agent.get(`${API}/lessons/pending-confirmation`);

    expect(response.body).toEqual([]);
  });
});

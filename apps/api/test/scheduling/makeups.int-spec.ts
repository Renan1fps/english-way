import { LessonHooks } from '../../src/modules/scheduling';
import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';
import { MakeupCredit } from '../../src/modules/scheduling/entities/makeup-credit.entity';
import { createStudent } from '../factories/student.factory';
import { MONDAY, NEXT_MONDAY, setUp, signInStudent, TUESDAY_9H } from './makeups-app';
import { API, createSchedulingApp, signUpTeacher } from './scheduling-app';
import type { SchedulingApp } from './scheduling-app';

const LINK = 'https://meet.example.com/aula';

let context: SchedulingApp;
let world: Awaited<ReturnType<typeof setUp>>;
const scheduled: string[] = [];

beforeAll(async () => {
  context = await createSchedulingApp();
  context.app.get(LessonHooks).register({
    onScheduled: (lesson) => {
      scheduled.push(lesson.id);
    },
  });
});

beforeEach(async () => {
  world = await setUp(context);
  scheduled.length = 0;
});

afterAll(async () => {
  await context.app.close();
});

const creditRows = () =>
  context.dataSource.getRepository(MakeupCredit).find({ order: { createdAt: 'ASC' } });

const slots = (from = '2027-01-18', to = '2027-01-19') =>
  world.student.agent.get(`${world.student.base}/makeup-slots`).query({ from, to });

const startTimes = async (from?: string, to?: string): Promise<string[]> =>
  (await slots(from, to)).body.map((slot: { startsAt: string }) => slot.startsAt);

const grantUrl = () => `${API}/students/${world.studentId}/makeups`;

const grant = (expiresAt = '2027-02-15T12:00:00Z') =>
  world.agent.post(grantUrl()).send({ expiresAt });

/** Cancels a lesson on time, which gives the student a make-up. */
const cancelForMakeup = async (body: object = {}): Promise<string> => {
  const lessonId = await world.createLesson(body);
  await world.studentCancel(lessonId).expect(200);
  return lessonId;
};

describe('Reposição', () => {
  test('Deve cancelar, gerar a reposição, listar horários, marcar e usar o crédito', async () => {
    const contractId = await world.createContract({ defaultMeetingUrl: LINK });
    await cancelForMakeup({ contractId, durationMin: 45 });

    expect(await world.makeups()).toEqual([
      {
        id: expect.any(String),
        expiresAt: '2027-02-17T13:00:00.000Z',
        sourceLessonStartsAt: MONDAY,
        grantedBy: 'policy',
      },
    ]);
    const offered = await slots();
    expect(offered.status).toBe(200);
    expect(offered.body[0]).toEqual({ startsAt: '2027-01-18T13:30:00.000Z', durationMin: 45 });

    const booked = await world.book(TUESDAY_9H);

    expect(booked.status).toBe(201);
    expect(booked.body.lesson).toMatchObject({
      startsAt: TUESDAY_9H,
      durationMin: 45,
      contractId,
      meetingUrl: LINK,
      isMakeup: true,
      status: 'scheduled',
    });
    expect((await creditRows())[0]!.usedByLessonId).toBe(booked.body.lesson.id);
    expect(scheduled).toContain(booked.body.lesson.id);
    expect(await world.makeups()).toEqual([]);
    expect((await slots()).body).toEqual([]);
  });

  test('Deve oferecer horários de 30 em 30 minutos sem as aulas e sem pouca antecedência', async () => {
    await grant().expect(201);
    await world.createLesson({ startsAt: TUESDAY_9H });

    expect(await startTimes()).toEqual([
      '2027-01-18T13:00:00.000Z',
      '2027-01-18T13:30:00.000Z',
      '2027-01-18T14:00:00.000Z',
      '2027-01-19T13:00:00.000Z',
    ]);
    context.clock.set('2027-01-17T13:30:00Z');
    expect((await startTimes())[0]).toBe('2027-01-18T13:30:00.000Z');
  });

  test('Não deve oferecer o horário da própria aula cancelada do contrato', async () => {
    await cancelForMakeup({ contractId: await world.createContract() });

    const offered = await startTimes('2027-01-18', '2027-01-18');
    const booked = await world.book(MONDAY);

    expect(offered).not.toContain(MONDAY);
    expect(booked.status).toBe(409);
    expect(booked.body.code).toBe('SLOT_UNAVAILABLE');
  });

  test.each([
    ['2027-01-20T13:00:00Z', 422, 'SLOT_OUTSIDE_AVAILABILITY'],
    ['2027-01-18T14:30:00Z', 422, 'SLOT_OUTSIDE_AVAILABILITY'],
    ['2027-01-15T11:00:00Z', 422, 'SLOT_IN_PAST'],
    ['2027-01-15T20:00:00Z', 422, 'SLOT_TOO_SOON'],
    [TUESDAY_9H, 409, 'SLOT_UNAVAILABLE'],
    ['2027-03-01T13:00:00Z', 422, 'POLICY_MAKEUP_EXPIRED'],
  ])('Não deve marcar em %s', async (startsAt, status, code) => {
    await grant().expect(201);
    await world.createLesson({ startsAt: TUESDAY_9H });

    const response = await world.book(startsAt);

    expect(response.status).toBe(status);
    expect(response.body.code).toBe(code);
    expect((await creditRows())[0]!.usedByLessonId).toBeNull();
  });

  test('Não deve marcar nem oferecer horários sem reposição', async () => {
    const response = await world.book(TUESDAY_9H);

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('POLICY_MAKEUP_NONE');
    expect((await slots()).body).toEqual([]);
  });

  test('Não deve listar nem usar uma reposição vencida', async () => {
    await grant('2027-01-16T12:00:00Z').expect(201);
    context.clock.set('2027-01-16T12:00:00Z');

    const response = await world.book(TUESDAY_9H);

    expect(response.body.code).toBe('POLICY_MAKEUP_EXPIRED');
    expect(await world.makeups()).toEqual([]);
  });

  test.each([
    ['invertido', '2027-01-19', '2027-01-18'],
    ['com mais de 14 dias', '2027-01-18', '2027-02-01'],
    ['com data inválida', '2027-01-18', 'amanhã'],
  ])('Não deve aceitar um período %s', async (_, from, to) => {
    const response = await slots(from, to);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Não deve aceitar um horário sem fuso', async () => {
    const response = await world.book('2027-01-19T09:00:00');

    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Deve deixar só um aluno marcar quando dois pedem o mesmo horário', async () => {
    const other = await createStudent(context.dataSource, { teacherId: world.teacherId });
    const second = await signInStudent(context, other.id);
    await grant().expect(201);
    await world.agent
      .post(`${API}/students/${other.id}/makeups`)
      .send({ expiresAt: '2027-02-15T12:00:00Z' })
      .expect(201);

    const responses = await Promise.all([world.book(TUESDAY_9H), world.book(TUESDAY_9H, second)]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await context.dataSource.getRepository(Lesson).count()).toBe(1);
  });

  test('Deve usar uma reposição uma única vez com muitos pedidos ao mesmo tempo', async () => {
    await grant().expect(201);
    const starts = Array.from({ length: 12 }, (_, index) =>
      index % 2 === 0 ? TUESDAY_9H : NEXT_MONDAY,
    );

    const responses = await Promise.all(starts.map((startsAt) => world.book(startsAt)));

    expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
    expect(await context.dataSource.getRepository(Lesson).count()).toBe(1);
  });
});

describe('Cancelamento de uma reposição', () => {
  const bookMakeup = async (): Promise<string> => {
    await cancelForMakeup();
    return (await world.book(TUESDAY_9H).expect(201)).body.lesson.id;
  };

  test('Deve devolver o crédito quando o aluno cancela dentro do prazo', async () => {
    const makeupId = await bookMakeup();

    const response = await world.studentCancel(makeupId);

    expect(response.body.outcome).toMatchObject({
      makeupGranted: false,
      makeupReturned: true,
      message: 'Cancelamento dentro do prazo: sua reposição foi devolvida e vale até 17/02.',
    });
    expect(await creditRows()).toEqual([expect.objectContaining({ usedByLessonId: null })]);
    await world.book(NEXT_MONDAY).expect(201);
  });

  test('Não deve devolver o crédito vencido', async () => {
    const makeupId = await bookMakeup();
    await context.dataSource
      .getRepository(MakeupCredit)
      .update({ usedByLessonId: makeupId }, { expiresAt: new Date('2027-01-15T12:00:00Z') });

    const response = await world.studentCancel(makeupId);

    expect(response.body.outcome).toMatchObject({ makeupReturned: false, makeupGranted: false });
    expect((await creditRows())[0]!.usedByLessonId).toBe(makeupId);
  });

  test('Não deve devolver o crédito no cancelamento tardio', async () => {
    const makeupId = await bookMakeup();
    context.clock.set('2027-01-19T11:00:00Z');

    const response = await world.studentCancel(makeupId);

    expect(response.body.outcome).toMatchObject({ kind: 'late', makeupReturned: false });
    expect((await creditRows())[0]!.usedByLessonId).toBe(makeupId);
  });

  test('Deve dar um crédito novo quando o professor cancela a reposição', async () => {
    const makeupId = await bookMakeup();

    const response = await world.cancel(makeupId);

    expect(response.body.outcome.makeupGranted).toBe(true);
    expect((await creditRows()).map((credit) => credit.grantedBy)).toEqual([
      'policy',
      'teacher_cancel',
    ]);
    expect(await world.makeups()).toEqual([
      expect.objectContaining({ sourceLessonStartsAt: TUESDAY_9H }),
    ]);
  });
});

describe('Reposições pelo professor', () => {
  test('Deve dar, listar e remover uma reposição manual', async () => {
    const created = await grant();

    expect(created.status).toBe(201);
    const makeup = {
      id: expect.any(String),
      expiresAt: '2027-02-15T12:00:00.000Z',
      sourceLessonStartsAt: null,
      grantedBy: 'manual',
    };
    expect(created.body).toEqual(makeup);
    expect((await world.agent.get(grantUrl())).body).toEqual([makeup]);
    await world.agent.delete(`${API}/makeups/${created.body.id}`).expect(204);
    expect(await creditRows()).toEqual([]);
  });

  test('Deve marcar 60 minutos sem contrato com uma reposição manual', async () => {
    await grant().expect(201);

    const response = await world.book(TUESDAY_9H);

    expect(response.body.lesson).toMatchObject({
      durationMin: 60,
      contractId: null,
      isMakeup: true,
    });
  });

  test('Não deve remover uma reposição usada', async () => {
    const { body } = await grant();
    await world.book(TUESDAY_9H).expect(201);

    const response = await world.agent.delete(`${API}/makeups/${body.id}`);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('MAKEUP_ALREADY_USED');
  });

  test.each(['2027-01-15T12:00:00Z', '2027-02-15'])(
    'Não deve aceitar a validade %s',
    async (expiresAt) => {
      const response = await grant(expiresAt);

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_FAILED');
    },
  );

  test('Não deve deixar outro professor ver, dar ou remover reposições', async () => {
    const { body } = await grant();
    const intruder = await signUpTeacher(context);
    const expiresAt = '2027-02-15T12:00:00Z';

    const responses = await Promise.all([
      intruder.agent.get(grantUrl()),
      intruder.agent.post(grantUrl()).send({ expiresAt }),
      intruder.agent.delete(`${API}/makeups/${body.id}`),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404]);
    expect(await creditRows()).toHaveLength(1);
  });
});

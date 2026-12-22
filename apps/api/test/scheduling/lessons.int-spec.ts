import type TestAgent from 'supertest/lib/agent';
import { LessonHooks, LessonsService } from '../../src/modules/scheduling';
import type { LessonEvents } from '../../src/modules/scheduling';
import { createLesson } from '../factories/lesson.factory';
import { createStudent } from '../factories/student.factory';
import { API, createSchedulingApp, reset, signUpTeacher } from './scheduling-app';
import type { SchedulingApp } from './scheduling-app';

const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const MONDAY_10H = '2027-01-18T13:00:00.000Z';
const LINK = 'https://meet.example.com/aula';
const RANGE = { from: '2027-01-15', to: '2027-02-15' };

let context: SchedulingApp;
let lessons: LessonsService;
let agent: TestAgent;
let teacherId: string;
let studentId: string;
const events: string[] = [];

beforeAll(async () => {
  context = await createSchedulingApp();
  lessons = context.app.get(LessonsService);
  const record =
    (name: string): LessonEvents['onScheduled'] =>
    (lesson) => {
      events.push(`${name}:${lesson.startsAt.toISOString()}`);
    };
  context.app.get(LessonHooks).register({
    onScheduled: record('scheduled'),
    onRescheduled: record('rescheduled'),
  });
});

beforeEach(async () => {
  ({ teacherId, studentId, agent } = await reset(context));
  events.length = 0;
});

afterAll(async () => {
  await context.app.close();
});

const create = (body: object = {}) =>
  agent.post(`${API}/lessons`).send({ studentId, startsAt: MONDAY_10H, durationMin: 60, ...body });

const list = (query: object = RANGE) => agent.get(`${API}/lessons`).query(query);

const patch = (id: string, body: object) => agent.patch(`${API}/lessons/${id}`).send(body);

const createContract = async (body: object = {}, student = studentId): Promise<string> => {
  const contract = { type: 'per_lesson', priceCents: 9000, startsOn: '2027-01-01', ...body };
  const response = await agent.post(`${API}/students/${student}/contracts`).send(contract);
  return response.body.id;
};

describe('Disponibilidade', () => {
  const put = (windows: object[]) => agent.put(`${API}/availability`).send({ windows });
  const monday = { weekday: 1, startTime: '08:00', endTime: '12:00' };

  test('Deve substituir todas as janelas e devolvê-las em ordem', async () => {
    await put([{ ...monday, weekday: 5 }]).expect(200);
    const night = { weekday: 2, startTime: '22:00', endTime: '24:00' };
    const response = await put([night, monday]);
    expect(response.body).toEqual({ windows: [monday, night] });
    expect((await agent.get(`${API}/availability`)).body).toEqual({ windows: [monday, night] });
    await put([]).expect(200);
    expect((await agent.get(`${API}/availability`)).body).toEqual({ windows: [] });
  });

  test('Deve juntar as janelas encostadas para os outros módulos', async () => {
    await put([monday, { weekday: 1, startTime: '12:00', endTime: '14:00' }]).expect(200);
    expect(await lessons.getAvailabilityWindows(teacherId)).toEqual([
      { weekday: 1, startTime: '08:00', endTime: '14:00' },
    ]);
  });

  test.each([
    ['sobrepostas', [monday, { ...monday, startTime: '11:00', endTime: '13:00' }], 'windows.1'],
    ['com fim antes do início', [{ ...monday, endTime: '07:00' }], 'windows.0'],
    ['com horário inválido', [{ ...monday, startTime: '8h' }], 'windows.0.startTime'],
    ['com fim depois de 24:00', [{ ...monday, endTime: '24:30' }], 'windows.0.endTime'],
    ['com dia inválido', [{ ...monday, weekday: 8 }], 'windows.0.weekday'],
  ])('Não deve aceitar janelas %s e manter as anteriores', async (_case, windows, field) => {
    await put([monday]).expect(200);
    const response = await put(windows);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.errors.map((error: { field: string }) => error.field)).toContain(field);
    expect((await agent.get(`${API}/availability`)).body).toEqual({ windows: [monday] });
  });

  test('Não deve mostrar nem alterar a disponibilidade de outro professor', async () => {
    await put([monday]).expect(200);
    const other = await signUpTeacher(context);
    expect((await other.agent.get(`${API}/availability`)).body).toEqual({ windows: [] });
    await other.agent.put(`${API}/availability`).send({ windows: [] }).expect(200);
    expect((await agent.get(`${API}/availability`)).body).toEqual({ windows: [monday] });
  });
});

describe('Criação de aulas', () => {
  test('Deve criar uma aula avulsa fora da disponibilidade e listá-la', async () => {
    const response = await create({ meetingUrl: LINK });
    expect(response.status).toBe(201);
    const expected = {
      id: expect.any(String),
      studentId,
      studentName: 'Bruno Lima',
      contractId: null,
      startsAt: MONDAY_10H,
      durationMin: 60,
      status: 'scheduled',
      isMakeup: false,
      meetingUrl: LINK,
    };
    expect(response.body).toEqual(expected);
    expect((await list()).body).toEqual([expected]);
    expect(events).toEqual([`scheduled:${MONDAY_10H}`]);
  });

  test('Deve usar o link padrão do contrato', async () => {
    const contractId = await createContract({ defaultMeetingUrl: LINK });
    const response = await create({ contractId });
    expect(response.body).toMatchObject({ contractId, meetingUrl: LINK });
  });

  test('Não deve aceitar o horário de outra aula, mas deve aceitar o horário seguinte', async () => {
    await create().expect(201);
    const clash = await create({ startsAt: '2027-01-18T13:59:00Z' });
    expect(clash.status).toBe(409);
    expect(clash.body.code).toBe('SLOT_UNAVAILABLE');
    await create({ startsAt: '2027-01-18T14:00:00Z' }).expect(201);
    await create({ startsAt: '2027-01-18T12:00:00Z' }).expect(201);
  });

  test('Deve deixar só um de dois pedidos simultâneos ficar com o horário', async () => {
    const responses = await Promise.all([create(), create()]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
  });

  test('Deve aceitar o horário de uma aula cancelada', async () => {
    await createLesson(context.dataSource, { teacherId, studentId, status: 'canceled' });
    await create().expect(201);
  });

  test('Não deve repetir no contrato o início de uma aula cancelada', async () => {
    const contractId = await createContract();
    const canceled = { teacherId, studentId, contractId, status: 'canceled' as const };
    await createLesson(context.dataSource, canceled);
    const response = await create({ contractId });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('SLOT_UNAVAILABLE');
  });

  test.each([
    ['início sem fuso', { startsAt: '2027-01-18T10:00:00' }, 'startsAt'],
    ['início que não é data', { startsAt: 'amanhã' }, 'startsAt'],
    ['duração zero', { durationMin: 0 }, 'durationMin'],
    ['link sem protocolo', { meetingUrl: 'meet.example.com' }, 'meetingUrl'],
  ])('Não deve aceitar %s', async (_case, body, field) => {
    const response = await create(body);
    expect(response.status).toBe(400);
    expect(response.body.errors.map((error: { field: string }) => error.field)).toContain(field);
  });

  test('Não deve criar aula para aluno ou contrato de outro professor', async () => {
    const contractId = await createContract();
    const other = await signUpTeacher(context);
    const body = { startsAt: MONDAY_10H, durationMin: 60 };
    await other.agent
      .post(`${API}/lessons`)
      .send({ ...body, studentId })
      .expect(404);
    const stolen = { ...body, studentId: other.studentId, contractId };
    await other.agent.post(`${API}/lessons`).send(stolen).expect(404);
  });

  test('Não deve usar o contrato de outro aluno', async () => {
    const second = (await createStudent(context.dataSource, { teacherId })).id;
    const contractId = await createContract({}, second);
    await create({ contractId }).expect(404);
  });
});

describe('Listagem de aulas', () => {
  test('Deve filtrar pelo período no fuso do professor e pelo aluno', async () => {
    const second = (await createStudent(context.dataSource, { teacherId, name: 'Carla' })).id;
    await create({ startsAt: '2027-01-19T02:00:00Z' }).expect(201);
    await create({ startsAt: '2027-01-19T03:00:00Z', studentId: second }).expect(201);
    const day = await list({ from: '2027-01-18', to: '2027-01-18' });
    expect(day.body.map((lesson: { startsAt: string }) => lesson.startsAt)).toEqual([
      '2027-01-19T02:00:00.000Z',
    ]);
    const hers = await list({ ...RANGE, studentId: second });
    expect(hers.body.map((lesson: { studentName: string }) => lesson.studentName)).toEqual([
      'Carla',
    ]);
  });

  test.each([
    ['mais de 62 dias', { from: '2027-01-01', to: '2027-03-04' }],
    ['fim antes do início', { from: '2027-01-02', to: '2027-01-01' }],
    ['data inexistente', { from: '2027-02-30', to: '2027-03-01' }],
    ['sem período', {}],
  ])('Não deve aceitar %s', async (_case, query) => {
    const response = await list(query);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Deve aceitar exatamente 62 dias', async () => {
    await list({ from: '2027-01-01', to: '2027-03-03' }).expect(200);
  });

  test('Não deve mostrar aulas nem alunos de outro professor', async () => {
    await create().expect(201);
    const other = await signUpTeacher(context);
    expect((await other.agent.get(`${API}/lessons`).query(RANGE)).body).toEqual([]);
    await other.agent
      .get(`${API}/lessons`)
      .query({ ...RANGE, studentId })
      .expect(404);
  });
});

describe('Remarcação', () => {
  test('Deve remarcar, avisar os interessados e permitir sobrepor o próprio horário', async () => {
    const { id } = (await create().expect(201)).body;
    events.length = 0;
    const startsAt = '2027-01-18T13:30:00.000Z';
    const response = await patch(id, { startsAt, durationMin: 45, meetingUrl: LINK });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id, startsAt, durationMin: 45, meetingUrl: LINK });
    expect(events).toEqual([`rescheduled:${startsAt}`]);
    expect((await patch(id, { meetingUrl: null })).body.meetingUrl).toBeNull();
  });

  test('Não deve avisar quando nada muda', async () => {
    const { id } = (await create().expect(201)).body;
    events.length = 0;
    await patch(id, { startsAt: MONDAY_10H }).expect(200);
    await patch(id, {}).expect(200);
    expect(events).toEqual([]);
  });

  test('Não deve remarcar para cima de outra aula', async () => {
    await create().expect(201);
    const { id } = (await create({ startsAt: '2027-01-18T15:00:00Z' }).expect(201)).body;
    const response = await patch(id, { startsAt: '2027-01-18T13:30:00Z' });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('SLOT_UNAVAILABLE');
  });

  test.each(['completed', 'canceled', 'no_show'] as const)(
    'Não deve alterar uma aula %s',
    async (status) => {
      const lesson = await createLesson(context.dataSource, { teacherId, studentId, status });
      const response = await patch(lesson.id, { durationMin: 30 });
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('LESSON_NOT_SCHEDULED');
    },
  );

  test('Não deve alterar uma aula que não existe ou é de outro professor', async () => {
    const { id } = (await create().expect(201)).body;
    const other = await signUpTeacher(context);
    await other.agent.patch(`${API}/lessons/${id}`).send({ durationMin: 30 }).expect(404);
    await patch(MISSING_ID, { durationMin: 30 }).expect(404);
    await patch('abc', { durationMin: 30 }).expect(404);
  });
});

describe('LessonsService para os outros módulos', () => {
  const period = { from: new Date('2027-01-18T00:00:00Z'), to: new Date('2027-01-19T00:00:00Z') };
  const at = (time: string) => new Date(`2027-01-18T${time}:00Z`);

  test('Deve informar ocupação, aulas do aluno e aulas concluídas', async () => {
    const owner = { teacherId, studentId };
    const done = { ...owner, startsAt: at('13:00'), status: 'completed' as const };
    const first = await createLesson(context.dataSource, done);
    await createLesson(context.dataSource, {
      ...owner,
      startsAt: at('15:00'),
      status: 'canceled',
    });
    expect(await lessons.getBusyIntervals(teacherId, at('13:30'), at('16:00'))).toEqual([
      { startsAt: at('13:00'), endsAt: at('14:00') },
    ]);
    expect(await lessons.getBusyIntervals(teacherId, at('14:00'), at('15:00'))).toEqual([]);
    expect(await lessons.listForStudent(teacherId, studentId, period)).toHaveLength(2);
    expect(await lessons.countCompletedInPeriod(teacherId, { ...period, studentId })).toBe(1);
    expect(await lessons.getForTeacher(teacherId, first.id)).toMatchObject({ id: first.id });
  });

  test('Deve criar uma reposição na transação de quem chamou', async () => {
    const input = { studentId, startsAt: at('13:00'), durationMin: 60, isMakeup: true };
    const work = context.dataSource.transaction(async (manager) => {
      await lessons.createLesson(teacherId, input, manager);
      throw new Error('credit failed');
    });
    await expect(work).rejects.toThrow('credit failed');
    expect(await lessons.listForStudent(teacherId, studentId, period)).toEqual([]);
    expect(await lessons.createLesson(teacherId, input)).toMatchObject({ isMakeup: true });
  });
});

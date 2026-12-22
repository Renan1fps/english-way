import type TestAgent from 'supertest/lib/agent';
import { LessonHooks } from '../../src/modules/scheduling';
import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';
import { createStudent } from '../factories/student.factory';
import { runJob } from '../utils';
import { API, createSchedulingApp, drainJobs, lessonsOf, reset } from './scheduling-app';
import type { SchedulingApp } from './scheduling-app';

const MONDAY_10H = { weekday: 1, start: '10:00', durationMin: 60 };
const MONTHLY = {
  type: 'monthly',
  priceCents: 40000,
  slots: [MONDAY_10H],
  billingDay: 5,
  startsOn: '2027-01-01',
};
const LINK = 'https://meet.example.com/aula';
/** The Mondays at 10:00 in São Paulo within 8 weeks of the clock. */
const MONDAYS = ['01-18', '01-25', '02-01', '02-08', '02-15', '02-22', '03-01', '03-08'];
const at = (days: string[], time = '13:00') => days.map((day) => `2027-${day}T${time}:00.000Z`);

let context: SchedulingApp;
let agent: TestAgent;
let teacherId: string;
let studentId: string;
const canceled: string[] = [];

beforeAll(async () => {
  context = await createSchedulingApp();
  context.app.get(LessonHooks).register({
    onCanceled: (lesson) => {
      canceled.push(lesson.startsAt.toISOString());
    },
  });
});

beforeEach(async () => {
  ({ teacherId, studentId, agent } = await reset(context));
  canceled.length = 0;
});

afterAll(async () => {
  await context.app.close();
});

/** Creates the contract and runs the job it asked for. */
async function createContract(body: object = MONTHLY, student = studentId): Promise<string> {
  const response = await agent.post(`${API}/students/${student}/contracts`).send(body).expect(201);
  await drainJobs(context);
  return response.body.id;
}

async function change(contractId: string, body: object): Promise<void> {
  await agent.patch(`${API}/contracts/${contractId}`).send(body).expect(200);
  await drainJobs(context);
}

async function pause(contractId: string, fromDate: string, untilDate: string): Promise<string> {
  const path = `${API}/contracts/${contractId}/pauses`;
  const response = await agent.post(path).send({ fromDate, untilDate }).expect(201);
  await drainJobs(context);
  return response.body.id;
}

const startsOf = async (contractId: string) =>
  (await lessonsOf(context, contractId)).map((lesson) => lesson.startsAt.toISOString());

const daily = () =>
  runJob(context.app, 'lessons.generate-recurring', { scheduledFor: '2027-01-15T06:00:00.000Z' });

const reschedule = (lesson: Lesson, startsAt: string) =>
  agent.patch(`${API}/lessons/${lesson.id}`).send({ startsAt }).expect(200);

describe('Geração de aulas recorrentes', () => {
  test('Deve pedir a geração na transação ao criar um contrato com horários', async () => {
    const response = await agent.post(`${API}/students/${studentId}/contracts`).send(MONTHLY);
    expect(context.jobs.jobs).toEqual([
      {
        name: 'lessons.generate-recurring',
        data: { contractId: response.body.id },
        options: { tx: expect.anything() },
      },
    ]);
  });

  test('Não deve pedir a geração sem horários', async () => {
    await agent
      .post(`${API}/students/${studentId}/contracts`)
      .send({ type: 'per_lesson', priceCents: 9000, startsOn: '2027-01-01' })
      .expect(201);
    expect(context.jobs.jobs).toEqual([]);
  });

  test('Deve materializar 8 semanas e não duplicar ao repetir', async () => {
    const contractId = await createContract({ ...MONTHLY, defaultMeetingUrl: LINK });
    await runJob(context.app, 'lessons.generate-recurring', { contractId });
    await daily();
    await daily();
    const generated = await lessonsOf(context, contractId);
    expect(generated.map((lesson) => lesson.startsAt.toISOString())).toEqual(at(MONDAYS));
    expect(generated[0]).toMatchObject({
      teacherId,
      studentId,
      durationMin: 60,
      status: 'scheduled',
      meetingUrl: LINK,
      isMakeup: false,
    });
  });

  test('Deve avançar a janela na execução diária', async () => {
    const contractId = await createContract();
    context.clock.set('2027-01-22T12:00:00Z');
    await daily();
    expect(await startsOf(contractId)).toEqual(at([...MONDAYS, '03-15']));
  });

  test('Deve gerar o contrato na execução diária mesmo sem o pedido da mudança', async () => {
    const response = await agent.post(`${API}/students/${studentId}/contracts`).send(MONTHLY);
    await daily();
    expect(await startsOf(response.body.id)).toEqual(at(MONDAYS));
  });

  test('Deve respeitar o início e o término do contrato', async () => {
    const period = { startsOn: '2027-01-25', endsOn: '2027-02-08' };
    const contractId = await createContract({ ...MONTHLY, ...period });
    expect(await startsOf(contractId)).toEqual(at(['01-25', '02-01', '02-08']));
  });

  test('Deve remover as aulas depois do novo término e avisar os interessados', async () => {
    const contractId = await createContract();
    await change(contractId, { status: 'ended', endsOn: '2027-01-25' });
    expect(await startsOf(contractId)).toEqual(at(['01-18', '01-25']));
    expect(canceled).toEqual(at(MONDAYS.slice(2)));
    await daily();
    expect(await startsOf(contractId)).toHaveLength(2);
  });

  test('Deve remover as aulas da pausa e não gerá-las de novo', async () => {
    const contractId = await createContract();
    const pauseId = await pause(contractId, '2027-02-01', '2027-02-15');
    const remaining = at(['01-18', '01-25', '02-22', '03-01', '03-08']);
    expect(await startsOf(contractId)).toEqual(remaining);
    await daily();
    expect(await startsOf(contractId)).toEqual(remaining);
    await agent.delete(`${API}/contracts/${contractId}/pauses/${pauseId}`).expect(204);
    await drainJobs(context);
    expect(await startsOf(contractId)).toEqual(at(MONDAYS));
  });

  test('Deve remover da pausa também as aulas remarcadas ou criadas à mão', async () => {
    const contractId = await createContract();
    const [first] = await lessonsOf(context, contractId);
    await reschedule(first!, '2027-02-02T13:00:00Z');
    const manual = { studentId, contractId, startsAt: '2027-02-03T13:00:00Z', durationMin: 60 };
    await agent.post(`${API}/lessons`).send(manual).expect(201);
    await pause(contractId, '2027-02-01', '2027-02-07');
    await daily();
    const left = (await lessonsOf(context, contractId)).map((lesson) => [
      lesson.startsAt.toISOString(),
      lesson.status,
    ]);
    // The moved lesson came from a date outside the pause, which must stay taken.
    const kept = at(MONDAYS.slice(1).filter((day) => day !== '02-01'));
    const expected = [...kept.map((start) => [start, 'scheduled']), [...at(['02-02']), 'canceled']];
    expect(left).toEqual(expected.sort());
  });

  test('Deve regenerar as aulas intocadas quando o horário muda', async () => {
    const contractId = await createContract();
    const [first, second] = await lessonsOf(context, contractId);
    await reschedule(first!, '2027-01-19T13:00:00Z');
    await context.dataSource.getRepository(Lesson).update(second!.id, { status: 'canceled' });
    await change(contractId, { slots: [{ ...MONDAY_10H, start: '11:00' }] });
    const moved = at(MONDAYS, '14:00');
    expect(await startsOf(contractId)).toEqual([...at(['01-19', '01-25']), ...moved].sort());
  });

  test('Não deve recriar o horário de uma aula remarcada ou cancelada', async () => {
    const contractId = await createContract();
    const [first, second] = await lessonsOf(context, contractId);
    await reschedule(first!, '2027-01-19T13:00:00Z');
    await context.dataSource.getRepository(Lesson).update(second!.id, { status: 'canceled' });
    await daily();
    expect(await startsOf(contractId)).toEqual(at(['01-19', ...MONDAYS.slice(1)]));
  });

  test('Deve trocar a duração e o link das aulas intocadas', async () => {
    const contractId = await createContract();
    await change(contractId, { slots: [{ ...MONDAY_10H, durationMin: 30 }] });
    await change(contractId, { defaultMeetingUrl: LINK });
    const lessons = await lessonsOf(context, contractId);
    expect(lessons.map((lesson) => [lesson.durationMin, lesson.meetingUrl])).toEqual(
      MONDAYS.map(() => [30, LINK]),
    );
  });

  test('Deve remover as aulas futuras quando o contrato perde os horários', async () => {
    const perLesson = { ...MONTHLY, type: 'per_lesson', billingDay: undefined };
    const contractId = await createContract(perLesson);
    await change(contractId, { slots: null });
    expect(await startsOf(contractId)).toEqual([]);
  });

  test('Não deve mexer nas aulas que já começaram', async () => {
    const contractId = await createContract();
    context.clock.set('2027-01-18T13:30:00Z');
    await change(contractId, { slots: [{ ...MONDAY_10H, weekday: 2 }] });
    expect((await startsOf(contractId))[0]).toBe('2027-01-18T13:00:00.000Z');
    expect((await startsOf(contractId))[1]).toBe('2027-01-19T13:00:00.000Z');
  });

  test('Deve gerar os contratos de todos os professores, cada um no seu fuso', async () => {
    const first = await createContract();
    const second = (await createStudent(context.dataSource, { teacherId })).id;
    await agent.patch(`/api/v1/teacher/profile`).send({ timezone: 'America/Manaus' });
    const other = await createContract(
      { ...MONTHLY, slots: [{ ...MONDAY_10H, weekday: 2 }] },
      second,
    );
    await context.dataSource.query('DELETE FROM lessons');
    await daily();
    expect((await startsOf(first))[0]).toBe('2027-01-18T14:00:00.000Z');
    expect((await startsOf(other))[0]).toBe('2027-01-19T14:00:00.000Z');
  });

  test('Deve ignorar o pedido de um contrato que não existe mais', async () => {
    const contractId = '99999999-9999-4999-8999-999999999999';
    await expect(
      runJob(context.app, 'lessons.generate-recurring', { contractId }),
    ).resolves.toBeUndefined();
  });
});

import type TestAgent from 'supertest/lib/agent';
import { ContractsService } from '../../src/modules/contracts';
import { Student } from '../../src/modules/students/entities/student.entity';
import { createUser } from '../factories/user.factory';
import { signIn } from '../utils';
import { API, reset } from './scheduling-app';
import type { SchedulingApp } from './scheduling-app';

/** Mondays at 10:00 for the teacher, in America/Sao_Paulo. NOW is the Friday before. */
export const MONDAY = '2027-01-18T13:00:00.000Z';
export const NEXT_MONDAY = '2027-01-25T13:00:00.000Z';
export const TUESDAY_9H = '2027-01-19T12:00:00.000Z';
export const WINDOWS = [
  { weekday: 1, startTime: '10:00', endTime: '12:00' },
  { weekday: 2, startTime: '09:00', endTime: '11:00' },
];

export type SignedStudent = { studentId: string; agent: TestAgent; base: string };

/** The student's own session, on an existing enrollment. */
export async function signInStudent(
  { app, dataSource }: SchedulingApp,
  studentId: string,
): Promise<SignedStudent> {
  const user = await createUser(dataSource);
  await dataSource.getRepository(Student).update(studentId, { userId: user.id });
  const base = `/api/v1/student/enrollments/${studentId}`;
  return { studentId, base, agent: await signIn(app, user.email) };
}

/** A teacher with availability on Mondays and Tuesdays and one signed-in student. */
export async function setUp(context: SchedulingApp) {
  const teacher = await reset(context);
  const { agent } = teacher;
  await agent.put(`${API}/availability`).send({ windows: WINDOWS }).expect(200);
  const student = await signInStudent(context, teacher.studentId);

  const createLesson = async (body: object = {}): Promise<string> => {
    const lesson = { studentId: teacher.studentId, startsAt: MONDAY, durationMin: 60, ...body };
    return (await agent.post(`${API}/lessons`).send(lesson).expect(201)).body.id;
  };
  const createContract = async (body: object = {}): Promise<string> => {
    const contract = { type: 'per_lesson', priceCents: 9000, startsOn: '2027-01-01', ...body };
    const url = `${API}/students/${teacher.studentId}/contracts`;
    return (await agent.post(url).send(contract).expect(201)).body.id;
  };
  const createPack = async (lessonsPerPack = 2): Promise<string> => {
    const contractId = await createContract({ type: 'pack', priceCents: 80000, lessonsPerPack });
    const purchase = { contractId, purchasedOn: '2027-01-15' };
    await context.app.get(ContractsService).recordPackPurchase(teacher.teacherId, purchase);
    return contractId;
  };
  const balance = async (): Promise<number> =>
    (await agent.get(`${API}/students/${teacher.studentId}/credits`)).body.balance;
  const savePolicy = async (changes: object) => {
    const policy = {
      cancellationNoticeHours: 24,
      lateCancelCountsAsGiven: true,
      makeupsPerMonth: 1,
      makeupExpiryDays: 30,
      packCreditExpiryDays: 90,
    };
    await agent
      .put(`${API}/policy`)
      .send({ ...policy, ...changes })
      .expect(200);
  };
  const cancel = (lessonId: string, body: object = {}) =>
    agent.post(`${API}/lessons/${lessonId}/cancel`).send(body);
  const studentCancel = (lessonId: string, body: object = {}) =>
    student.agent.post(`${student.base}/lessons/${lessonId}/cancel`).send(body);
  const book = (startsAt: string, who: SignedStudent = student) =>
    who.agent.post(`${who.base}/makeups`).send({ startsAt });
  const makeups = async () => (await student.agent.get(`${student.base}/makeups`)).body;

  return {
    ...teacher,
    ...{ student, createLesson, createContract, createPack, balance, savePolicy },
    ...{ cancel, studentCancel, book, makeups },
  };
}

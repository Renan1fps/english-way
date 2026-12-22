import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createContract } from '../factories/contract.factory';
import { API, createSchedulingApp, reset } from '../scheduling/scheduling-app';
import type { SchedulingApp } from '../scheduling/scheduling-app';
import { runJob } from '../utils';

// More than the pool of 10: a transaction that asked for a second connection would starve.
const PARALLEL = 12;

let context: SchedulingApp;
let teacher: Awaited<ReturnType<typeof reset>>;

beforeAll(async () => {
  context = await createSchedulingApp();
});

beforeEach(async () => {
  teacher = await reset(context);
  await context.dataSource
    .getRepository(Teacher)
    .update({ id: teacher.teacherId }, { platformPaymentsEnabled: true });
});

afterAll(async () => {
  await context.app.close();
});

const contract = (overrides: object) => {
  const { teacherId, studentId } = teacher;
  return createContract(context.dataSource, { teacherId, studentId, ...overrides });
};

const inParallel = <T>(work: () => PromiseLike<T>) =>
  Promise.all(Array.from({ length: PARALLEL }, () => work()));

test('Deve vender pacotes em paralelo sem travar o pool de conexões', async () => {
  const pack = { type: 'pack' as const, lessonsPerPack: 4, billingDay: null };
  const { id } = await contract({ ...pack, collectionMode: 'platform' });

  let day = 10;
  const responses = await inParallel(() =>
    teacher.agent.post(`${API}/contracts/${id}/packs`).send({ purchasedOn: `2027-01-${day++}` }),
  );

  expect(responses.map((response) => response.status)).toEqual(Array(PARALLEL).fill(201));
  await teacher.agent.get('/api/v1/health').expect(200);
});

test('Deve encerrar o mesmo contrato em paralelo sem travar o pool de conexões', async () => {
  const { id } = await contract({ type: 'per_lesson', billingDay: null });

  const responses = await inParallel(() =>
    teacher.agent.patch(`${API}/contracts/${id}`).send({ status: 'ended' }),
  );

  const statuses = responses.map((response) => response.status).sort();
  expect(statuses).toEqual([200, ...Array(PARALLEL - 1).fill(409)]);
});

test('Deve gerar aulas em paralelo sem travar o pool de conexões', async () => {
  const slots = [{ weekday: 1, start: '10:00', durationMin: 60 }];
  const { id: contractId } = await contract({ slots });

  const runs = inParallel(() => runJob(context.app, 'lessons.generate-recurring', { contractId }));

  await expect(runs).resolves.toHaveLength(PARALLEL);
});

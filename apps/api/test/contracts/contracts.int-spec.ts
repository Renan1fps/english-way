import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import { DataSource } from 'typeorm';
import type { FixedClock } from '../../src/common/clock';
import { ContractsService } from '../../src/modules/contracts';
import { CreditEntry } from '../../src/modules/contracts/entities/credit-entry.entity';
import { createLesson } from '../factories/lesson.factory';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, runJob, signIn, truncateAll } from '../utils';

const API = '/api/v1/teacher';
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const MONDAY_10H = { weekday: 1, start: '10:00', durationMin: 60 };

const MONTHLY = {
  type: 'monthly',
  priceCents: 40000,
  slots: [MONDAY_10H],
  billingDay: 5,
  startsOn: '2027-01-01',
};
const PACK = { type: 'pack', priceCents: 80000, lessonsPerPack: 2, startsOn: '2027-01-01' };
const PER_LESSON = { type: 'per_lesson', priceCents: 9000, startsOn: '2027-01-01' };

let app: NestExpressApplication;
let clock: FixedClock;
let dataSource: DataSource;
let contracts: ContractsService;
let agent: TestAgent;
let teacherId: string;
let studentId: string;
let lessonId: string;
let otherLessonId: string;

beforeAll(async () => {
  ({ app, clock, dataSource } = await createTestApp());
  contracts = app.get(ContractsService);
});

async function signUpTeacher() {
  const user = await createUser(dataSource);
  const id = (await createTeacher(dataSource, { userId: user.id })).id;
  return { teacherId: id, agent: await signIn(app, user.email) };
}

beforeEach(async () => {
  await truncateAll();
  clock.set('2027-01-15T12:00:00Z');
  ({ teacherId, agent } = await signUpTeacher());
  studentId = (await createStudent(dataSource, { teacherId })).id;
  const owner = { teacherId, studentId };
  lessonId = (await createLesson(dataSource, owner)).id;
  otherLessonId = (await createLesson(dataSource, owner)).id;
});

afterAll(async () => {
  await app.close();
});

const create = (body: object, student = studentId) =>
  agent.post(`${API}/students/${student}/contracts`).send(body);

const createContract = async (body: object, student = studentId): Promise<string> =>
  (await create(body, student).expect(201)).body.id;

const credits = async () => (await agent.get(`${API}/students/${studentId}/credits`)).body;

const otherStudent = async () => (await createStudent(dataSource, { teacherId })).id;

const consume = (contractId: string, lesson: string, at = clock.now()) =>
  contracts.consumeCredit(teacherId, { studentId, contractId, lessonId: lesson, at });

async function buyPack(purchasedOn = '2027-01-15'): Promise<string> {
  const contractId = await createContract(PACK);
  await contracts.recordPackPurchase(teacherId, { contractId, purchasedOn });
  return contractId;
}

describe('Criação de contratos', () => {
  test('Deve criar um contrato mensal com os padrões', async () => {
    const response = await create(MONTHLY);
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      ...MONTHLY,
      id: expect.any(String),
      studentId,
      lessonsPerPack: null,
      collectionMode: 'offline',
      defaultMeetingUrl: null,
      endsOn: null,
      status: 'active',
      pauses: [],
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  test.each([
    ['pacote', PACK],
    ['avulso', PER_LESSON],
    ['avulso com horário fixo', { ...PER_LESSON, slots: [MONDAY_10H] }],
  ])('Deve criar um contrato %s', async (_case, body) => {
    const response = await create(body);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject(body);
  });

  test.each([
    ['pacote sem quantidade', { ...PACK, lessonsPerPack: undefined }, 'lessonsPerPack'],
    ['mensal sem horários', { ...MONTHLY, slots: [] }, 'slots'],
    ['mensal sem dia de cobrança', { ...MONTHLY, billingDay: undefined }, 'billingDay'],
    ['dia de cobrança 29', { ...MONTHLY, billingDay: 29 }, 'billingDay'],
    ['preço negativo', { ...PER_LESSON, priceCents: -1 }, 'priceCents'],
    ['preço fracionado', { ...PER_LESSON, priceCents: 90.5 }, 'priceCents'],
    ['tipo desconhecido', { ...PER_LESSON, type: 'weekly' }, 'type'],
    ['data inexistente', { ...PER_LESSON, startsOn: '2027-02-30' }, 'startsOn'],
    ['término antes do início', { ...PER_LESSON, endsOn: '2026-12-31' }, 'endsOn'],
    [
      'horário inválido',
      { ...MONTHLY, slots: [{ ...MONDAY_10H, start: '25:00' }] },
      'slots.0.start',
    ],
    ['horários sobrepostos', { ...MONTHLY, slots: [MONDAY_10H, MONDAY_10H] }, 'slots'],
  ])('Não deve aceitar %s', async (_case, body, field) => {
    const response = await create(body);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.errors.map((error: { field: string }) => error.field)).toContain(field);
  });

  test('Não deve aceitar um segundo contrato mensal ativo para o aluno', async () => {
    await createContract(MONTHLY);
    const slots = [{ ...MONDAY_10H, weekday: 3 }];
    const response = await create({ ...MONTHLY, slots });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('MONTHLY_CONTRACT_EXISTS');
  });

  test('Não deve aceitar horário ocupado por outro aluno', async () => {
    await createContract(MONTHLY);
    const slots = [{ ...MONDAY_10H, start: '10:30' }];
    const response = await create({ ...PER_LESSON, slots }, await otherStudent());
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('SLOT_UNAVAILABLE');
  });

  test('Deve aceitar o mesmo horário em períodos que não se cruzam', async () => {
    await createContract({ ...MONTHLY, endsOn: '2027-03-31' });
    const response = await create({ ...MONTHLY, startsOn: '2027-04-01' }, await otherStudent());
    expect(response.status).toBe(201);
  });

  test('Deve aceitar o mesmo horário na agenda de outro professor', async () => {
    await createContract(MONTHLY);
    const other = await signUpTeacher();
    const student = await createStudent(dataSource, { teacherId: other.teacherId });
    await other.agent.post(`${API}/students/${student.id}/contracts`).send(MONTHLY).expect(201);
  });

  test('Deve deixar só um de dois pedidos simultâneos ficar com o horário', async () => {
    const second = await otherStudent();
    const responses = await Promise.all([create(MONTHLY), create(MONTHLY, second)]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
  });
});

describe('Consulta e alteração de contratos', () => {
  test('Deve listar os contratos do aluno e devolver um deles', async () => {
    const first = await createContract(PER_LESSON);
    const second = await createContract(PACK);
    const list = await agent.get(`${API}/students/${studentId}/contracts`);
    expect(list.body.map((contract: { id: string }) => contract.id)).toEqual([second, first]);
    const one = await agent.get(`${API}/contracts/${first}`);
    expect(one.body).toMatchObject({ ...PER_LESSON, id: first });
  });

  test('Deve alterar preço, horários, dia de cobrança e forma de recebimento', async () => {
    const id = await createContract(MONTHLY);
    const changes = {
      priceCents: 45000,
      slots: [{ ...MONDAY_10H, start: '10:30' }],
      billingDay: 10,
      collectionMode: 'platform',
    };
    const response = await agent.patch(`${API}/contracts/${id}`).send(changes);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject(changes);
  });

  test.each(['ended', 'canceled'])(
    'Deve encerrar com status %s na data de hoje do professor e liberar o horário',
    async (status) => {
      clock.set('2027-01-16T02:00:00Z');
      const id = await createContract(MONTHLY);
      const response = await agent.patch(`${API}/contracts/${id}`).send({ status });
      expect(response.body).toMatchObject({ status, endsOn: '2027-01-15' });
      await create(MONTHLY).expect(201);
    },
  );

  test('Deve usar a data de término informada ao encerrar', async () => {
    const id = await createContract(PER_LESSON);
    const changes = { status: 'ended', endsOn: '2027-02-28' };
    const response = await agent.patch(`${API}/contracts/${id}`).send(changes);
    expect(response.body).toMatchObject(changes);
  });

  test('Não deve alterar um contrato encerrado', async () => {
    const id = await createContract(PER_LESSON);
    await agent.patch(`${API}/contracts/${id}`).send({ status: 'ended' }).expect(200);
    const response = await agent.patch(`${API}/contracts/${id}`).send({ status: 'active' });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CONTRACT_NOT_ACTIVE');
  });

  test('Não deve mover um horário para cima de outro contrato', async () => {
    await createContract(MONTHLY);
    const slots = [{ ...MONDAY_10H, weekday: 2 }];
    const id = await createContract({ ...PER_LESSON, slots }, await otherStudent());
    const response = await agent.patch(`${API}/contracts/${id}`).send({ slots: [MONDAY_10H] });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('SLOT_UNAVAILABLE');
  });

  test.each([{ slots: null }, { priceCents: null }, { endsOn: '2026-01-01' }])(
    'Não deve aceitar a alteração %j',
    async (changes) => {
      const id = await createContract(MONTHLY);
      const response = await agent.patch(`${API}/contracts/${id}`).send(changes);
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_FAILED');
    },
  );

  test('Deve expor aos outros módulos os contratos ativos e suas pausas', async () => {
    const id = await createContract(MONTHLY);
    const ended = await createContract(PER_LESSON);
    await agent.patch(`${API}/contracts/${ended}`).send({ status: 'ended' }).expect(200);
    const active = await contracts.getActiveContracts(teacherId, { studentId });
    expect(active.map((contract) => contract.id)).toEqual([id]);
    expect(await contracts.getContract(teacherId, id)).toMatchObject({ id, teacherId });
    expect(await contracts.getPauses(teacherId, id)).toEqual([]);
  });
});

describe('Pausas', () => {
  const pause = (id: string, fromDate: string, untilDate: string) =>
    agent.post(`${API}/contracts/${id}/pauses`).send({ fromDate, untilDate });

  test('Deve pausar e remover uma pausa futura', async () => {
    const id = await createContract(MONTHLY);
    const created = await pause(id, '2027-02-01', '2027-02-15');
    expect(created.status).toBe(201);
    const contract = await agent.get(`${API}/contracts/${id}`);
    expect(contract.body.pauses).toEqual([created.body]);
    await agent.delete(`${API}/contracts/${id}/pauses/${created.body.id}`).expect(204);
    expect(await contracts.getPauses(teacherId, id)).toEqual([]);
  });

  test('Não deve aceitar pausas sobrepostas', async () => {
    const id = await createContract(MONTHLY);
    await pause(id, '2027-02-01', '2027-02-15').expect(201);
    await pause(id, '2027-02-16', '2027-02-20').expect(201);
    const response = await pause(id, '2027-02-15', '2027-02-15');
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('PAUSE_OVERLAP');
  });

  test('Não deve aceitar término antes do início', async () => {
    const response = await pause(await createContract(MONTHLY), '2027-02-02', '2027-02-01');
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Não deve remover uma pausa que já começou', async () => {
    const id = await createContract(MONTHLY);
    const created = await pause(id, '2027-01-15', '2027-01-20');
    const response = await agent.delete(`${API}/contracts/${id}/pauses/${created.body.id}`);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('PAUSE_ALREADY_STARTED');
  });

  test('Não deve remover a pausa por outro contrato', async () => {
    const created = await pause(await createContract(MONTHLY), '2027-02-01', '2027-02-02');
    const other = await createContract(PER_LESSON);
    await agent.delete(`${API}/contracts/${other}/pauses/${created.body.id}`).expect(404);
  });
});

describe('Créditos de pacote', () => {
  test('Deve registrar a compra com validade à meia-noite do professor', async () => {
    await buyPack('2027-01-15');
    expect(await credits()).toMatchObject({
      balance: 2,
      entries: [{ reason: 'purchase', delta: 2, expiresAt: '2027-04-16T03:00:00.000Z' }],
    });
    expect(await contracts.getBalance(teacherId, studentId)).toEqual({
      balance: 2,
      nextExpiry: new Date('2027-04-16T03:00:00.000Z'),
    });
  });

  const DEFAULT_POLICY = {
    cancellationNoticeHours: 24,
    lateCancelCountsAsGiven: true,
    makeupsPerMonth: 1,
    makeupExpiryDays: 30,
    packCreditExpiryDays: 30,
  };
  const saveDefaultPolicy = (packCreditExpiryDays: number | null) =>
    agent
      .put(`${API}/policy`)
      .send({ ...DEFAULT_POLICY, packCreditExpiryDays })
      .expect(200);
  const saveOverride = (packCreditExpiryDays: number | null) =>
    agent.put(`${API}/students/${studentId}/policy`).send({ packCreditExpiryDays }).expect(200);
  const nextExpiryOf = async () =>
    (await contracts.getBalance(teacherId, studentId)).nextExpiry?.toISOString() ?? null;

  test.each<[string, number | null, number | null | undefined, string | null]>([
    ['o prazo padrão do professor', 30, undefined, '2027-02-15T03:00:00.000Z'],
    ['o prazo próprio do aluno', 30, 10, '2027-01-26T03:00:00.000Z'],
    ['sem prazo pelo padrão do professor', null, undefined, null],
    ['sem prazo pela regra do aluno', 30, null, null],
  ])('Deve registrar a compra com %s', async (_case, teacherDays, studentDays, expiresAt) => {
    await saveDefaultPolicy(teacherDays);
    if (studentDays !== undefined) await saveOverride(studentDays);
    await buyPack('2027-01-15');
    expect((await credits()).entries[0].expiresAt).toBe(expiresAt);
    expect(await nextExpiryOf()).toBe(expiresAt);
  });

  test('Deve consumir e estornar uma única vez, mesmo repetindo', async () => {
    const contractId = await buyPack();
    const first = await consume(contractId, lessonId);
    expect(await consume(contractId, lessonId)).toEqual(first);
    expect((await credits()).balance).toBe(1);
    await contracts.refundCredit(teacherId, { lessonId: lessonId });
    await contracts.refundCredit(teacherId, { lessonId: lessonId });
    const statement = await credits();
    expect(statement.balance).toBe(2);
    expect(statement.entries.map((entry: CreditEntry) => entry.reason)).toEqual([
      'refunded',
      'consumed',
      'purchase',
    ]);
  });

  test('Deve ignorar o estorno de uma aula que não consumiu crédito', async () => {
    await buyPack();
    await contracts.refundCredit(teacherId, { lessonId: lessonId });
    expect((await credits()).entries).toHaveLength(1);
  });

  test('Não deve consumir sem saldo', async () => {
    const contractId = await createContract(PACK);
    await expect(consume(contractId, lessonId)).rejects.toMatchObject({
      status: 422,
      code: 'NO_CREDITS',
    });
  });

  test('Não deve gastar o último crédito duas vezes em paralelo', async () => {
    const contractId = await createContract({ ...PACK, lessonsPerPack: 1 });
    await contracts.recordPackPurchase(teacherId, { contractId, purchasedOn: '2027-01-15' });
    const results = await Promise.allSettled([
      consume(contractId, lessonId),
      consume(contractId, otherLessonId),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await credits()).balance).toBe(0);
  });

  test('Não deve vender créditos para um contrato que não é pacote', async () => {
    const contractId = await createContract(PER_LESSON);
    const purchase = { contractId, purchasedOn: '2027-01-15' };
    await expect(contracts.recordPackPurchase(teacherId, purchase)).rejects.toMatchObject({
      code: 'CONTRACT_NOT_PACK',
    });
  });

  test('Deve desfazer a compra junto com a transação de quem a chamou', async () => {
    const contractId = await createContract(PACK);
    const work = dataSource.transaction(async (manager) => {
      const purchase = { contractId, purchasedOn: '2027-01-15' };
      await contracts.recordPackPurchase(teacherId, purchase, manager);
      throw new Error('charge failed');
    });
    await expect(work).rejects.toThrow('charge failed');
    expect((await credits()).entries).toEqual([]);
  });

  test('Deve dar baixa na sobra vencida uma única vez', async () => {
    const contractId = await buyPack('2027-01-15');
    await consume(contractId, lessonId);
    const scheduledFor = '2027-04-16T03:30:00.000Z';
    clock.set(scheduledFor);
    expect((await contracts.getBalance(teacherId, studentId)).balance).toBe(0);
    await runJob(app, 'contracts.expire-credits', { scheduledFor });
    await runJob(app, 'contracts.expire-credits', { scheduledFor });
    const expired = await dataSource.getRepository(CreditEntry).findBy({ reason: 'expired' });
    expect(expired).toEqual([expect.objectContaining({ delta: -1, teacherId, studentId })]);
  });

  test('Não deve dar baixa antes do vencimento nem em outro professor', async () => {
    await buyPack('2027-01-15');
    const { teacherId: otherTeacher } = await signUpTeacher();
    expect(await contracts.expireCredits(teacherId, new Date('2027-04-16T02:59:59Z'))).toBe(0);
    expect(await contracts.expireCredits(otherTeacher, new Date('2027-04-17T00:00:00Z'))).toBe(0);
    expect(await contracts.expireCredits(teacherId, new Date('2027-04-16T03:00:00Z'))).toBe(1);
  });
});

describe('Isolamento entre professores', () => {
  let contractId: string;
  let pauseId: string;
  let intruder: TestAgent;
  let intruderId: string;

  beforeEach(async () => {
    contractId = await buyPack();
    const pause = { fromDate: '2027-02-01', untilDate: '2027-02-02' };
    pauseId = (await agent.post(`${API}/contracts/${contractId}/pauses`).send(pause)).body.id;
    ({ agent: intruder, teacherId: intruderId } = await signUpTeacher());
  });

  test.each<[string, () => ReturnType<TestAgent['get']>]>([
    ['POST contrato', () => intruder.post(`${API}/students/${studentId}/contracts`).send(PACK)],
    ['GET contratos', () => intruder.get(`${API}/students/${studentId}/contracts`)],
    ['GET créditos', () => intruder.get(`${API}/students/${studentId}/credits`)],
    ['GET contrato', () => intruder.get(`${API}/contracts/${contractId}`)],
    ['PATCH contrato', () => intruder.patch(`${API}/contracts/${contractId}`).send({})],
    [
      'POST pausa',
      () =>
        intruder
          .post(`${API}/contracts/${contractId}/pauses`)
          .send({ fromDate: '2027-03-01', untilDate: '2027-03-02' }),
    ],
    ['DELETE pausa', () => intruder.delete(`${API}/contracts/${contractId}/pauses/${pauseId}`)],
    ['GET contrato inexistente', () => agent.get(`${API}/contracts/${MISSING_ID}`)],
    ['GET id malformado', () => agent.get(`${API}/contracts/abc`)],
  ])('Deve responder 404 em %s', async (_route, request) => {
    const response = await request();
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });

  test('Não deve alcançar dados alheios pelo serviço', async () => {
    const notFound = { status: 404 };
    const purchase = { contractId, purchasedOn: '2027-01-15' };
    const usage = { studentId, contractId, lessonId: lessonId, at: clock.now() };
    await expect(contracts.getContract(intruderId, contractId)).rejects.toMatchObject(notFound);
    await expect(contracts.getPauses(intruderId, contractId)).rejects.toMatchObject(notFound);
    await expect(contracts.getBalance(intruderId, studentId)).rejects.toMatchObject(notFound);
    await expect(contracts.consumeCredit(intruderId, usage)).rejects.toMatchObject(notFound);
    await expect(contracts.recordPackPurchase(intruderId, purchase)).rejects.toMatchObject(
      notFound,
    );
    await consume(contractId, lessonId);
    await contracts.refundCredit(intruderId, { lessonId: lessonId });
    expect(await contracts.getActiveContracts(intruderId)).toEqual([]);
    expect((await contracts.getBalance(teacherId, studentId)).balance).toBe(1);
  });
});

import type TestAgent from 'supertest/lib/agent';
import { ChargesService } from '../../src/modules/billing';
import { CreditEntry } from '../../src/modules/contracts/entities/credit-entry.entity';
import { createContract } from '../factories/contract.factory';
import { createStudent } from '../factories/student.factory';
import { createUser } from '../factories/user.factory';
import { signIn } from '../utils';
import {
  API,
  chargesOf,
  createBillingApp,
  createCharge,
  NOW,
  reset,
  signUpTeacher,
} from './billing-app';
import type { BillingApp } from './billing-app';

const MISSING_ID = '99999999-9999-4999-8999-999999999999';

let context: BillingApp;
let agent: TestAgent;
let teacherId: string;
let studentId: string;

beforeAll(async () => {
  context = await createBillingApp();
});

beforeEach(async () => {
  ({ agent, teacherId, studentId } = await reset(context));
});

afterAll(async () => {
  await context.app.close();
});

const charge = (overrides: object = {}) =>
  createCharge(context, { teacherId, studentId, ...overrides });

const oneOff = (body: object = {}) =>
  agent.post(`${API}/charges`).send({
    studentId,
    amountCents: 5000,
    dueOn: '2027-01-30',
    description: 'Material',
    ...body,
  });

const markPaid = (id: string, body: object = {}) =>
  agent.post(`${API}/charges/${id}/mark-paid`).send(body);

const cancel = (id: string) => agent.post(`${API}/charges/${id}/cancel`);

async function packContract(overrides: object = {}) {
  const pack = { type: 'pack' as const, priceCents: 80000, lessonsPerPack: 8, billingDay: null };
  return createContract(context.dataSource, { teacherId, studentId, ...pack, ...overrides });
}

const buyPack = (contractId: string, purchasedOn = '2027-01-15') =>
  agent.post(`${API}/contracts/${contractId}/packs`).send({ purchasedOn });

const creditCount = () => context.dataSource.getRepository(CreditEntry).countBy({ teacherId });

describe('Cobrança avulsa', () => {
  test('Deve criar uma cobrança offline', async () => {
    const response = await oneOff();
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      studentId,
      studentName: 'Bruno Lima',
      amountCents: 5000,
      dueOn: '2027-01-30',
      description: 'Material',
      status: 'pending',
      kind: 'one_off',
      collectionMode: 'offline',
      contractId: null,
    });
    expect(response.body).not.toHaveProperty('gatewayChargeId');
  });

  test.each([
    ['valor zero', { amountCents: 0 }],
    ['valor fracionado', { amountCents: 10.5 }],
    ['data inexistente', { dueOn: '2027-02-30' }],
    ['descrição em branco', { description: '  ' }],
  ])('Não deve aceitar %s', async (_case, body) => {
    const response = await oneOff(body);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });
});

describe('Pagamento offline e cancelamento', () => {
  test.each(['pending', 'overdue'])(
    'Deve marcar uma cobrança %s como paga offline',
    async (status) => {
      const { id } = await charge({ status });
      const response = await markPaid(id);
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        status: 'paid',
        paidVia: 'offline',
        paidAt: new Date(NOW).toISOString(),
      });
    },
  );

  test('Deve aceitar a data do pagamento informada', async () => {
    const { id } = await charge();
    const response = await markPaid(id, { paidAt: '2027-01-10T15:00:00-03:00' });
    expect(response.body.paidAt).toBe('2027-01-10T18:00:00.000Z');
  });

  test.each([
    ['paid', 'CHARGE_ALREADY_PAID'],
    ['canceled', 'CHARGE_CANCELED'],
  ])('Não deve pagar nem cancelar uma cobrança %s', async (status, code) => {
    const { id } = await charge({ status });
    for (const response of [await markPaid(id), await cancel(id)]) {
      expect(response.status).toBe(409);
      expect(response.body.code).toBe(code);
    }
  });

  test('Deve cancelar uma cobrança em aberto', async () => {
    const { id } = await charge({ status: 'overdue' });
    const response = await cancel(id);
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('canceled');
    expect(context.gateway.cancelCharge).not.toHaveBeenCalled();
  });

  test.each([
    ['pagar', 'mark-paid'],
    ['cancelar', 'cancel'],
  ])('Deve desfazer a cobrança do gateway ao %s', async (_case, action) => {
    const { id } = await charge({ gateway: 'fake', gatewayChargeId: 'ext-1' });
    await agent.post(`${API}/charges/${id}/${action}`).expect(200);
    expect(context.gateway.cancelCharge).toHaveBeenCalledTimes(1);
  });
});

describe('Listagem', () => {
  test('Deve filtrar as cobranças e somar os totais', async () => {
    await charge({ amountCents: 100, dueOn: '2027-01-20' });
    await charge({ amountCents: 200, dueOn: '2027-01-02', status: 'overdue' });
    const paid = { status: 'paid', dueOn: '2027-01-05' };
    await charge({ ...paid, amountCents: 400, paidAt: new Date('2027-01-05T12:00:00Z') });
    // December 31st at 23:00 for the teacher.
    await charge({ ...paid, amountCents: 800, paidAt: new Date('2027-01-01T02:00:00Z') });
    const response = await agent.get(`${API}/charges?status=pending&from=2027-01-10&to=2027-01-31`);
    expect(response.status).toBe(200);
    expect(response.body.charges.map((item: { amountCents: number }) => item.amountCents)).toEqual([
      100,
    ]);
    expect(response.body.totals).toEqual({
      pendingCents: 100,
      overdueCents: 200,
      paidThisMonthCents: 400,
    });
  });

  test('Deve resumir a situação do aluno com as 6 últimas cobranças', async () => {
    for (const day of ['01', '02', '03', '04', '05', '06']) {
      await charge({ dueOn: `2027-01-${day}`, status: 'paid', paidAt: new Date(NOW) });
    }
    await charge({ amountCents: 300, dueOn: '2027-01-30' });
    const response = await agent.get(`${API}/students/${studentId}/billing`);
    expect(response.body).toMatchObject({
      status: 'pendente',
      openCents: 300,
      lastPaidAt: new Date(NOW).toISOString(),
    });
    expect(response.body.charges).toHaveLength(6);
  });
});

describe('Pacotes', () => {
  test('Deve criar os créditos e a cobrança juntos', async () => {
    const { id: contractId } = await packContract();
    const response = await buyPack(contractId);
    expect(response.status).toBe(201);
    expect(response.body.credits).toMatchObject({ delta: 8, reason: 'purchase' });
    expect(response.body.charge).toMatchObject({
      contractId,
      amountCents: 80000,
      dueOn: '2027-01-15',
      periodStart: '2027-01-15',
      kind: 'pack',
      description: 'Pacote de 8 aulas — Bruno Lima',
    });
  });

  test('Não deve criar créditos quando a cobrança falha', async () => {
    const { id: contractId } = await packContract();
    await buyPack(contractId).expect(201);
    const response = await buyPack(contractId);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('PACK_ALREADY_CHARGED');
    expect(await creditCount()).toBe(1);
    expect(await chargesOf(context, teacherId)).toHaveLength(1);
  });

  test('Deve vender um pacote gratuito sem cobrança', async () => {
    const { id: contractId } = await packContract({ priceCents: 0 });
    const response = await buyPack(contractId);
    expect(response.status).toBe(201);
    expect(response.body.charge).toBeNull();
    expect(await creditCount()).toBe(1);
  });

  test('Não deve vender pacote em um contrato que não é de pacote', async () => {
    const { id } = await createContract(context.dataSource, { teacherId, studentId });
    const response = await buyPack(id);
    expect(response.status).toBe(422);
    expect(response.body.code).toBe('CONTRACT_NOT_PACK');
  });
});

describe('Área do aluno', () => {
  async function enroll() {
    const user = await createUser(context.dataSource);
    const overrides = { teacherId, userId: user.id };
    const student = await createStudent(context.dataSource, overrides);
    return { student: await signIn(context.app, user.email), sid: student.id };
  }

  const chargesPath = (sid: string) => `/api/v1/student/enrollments/${sid}/charges`;

  test('Deve mostrar ao aluno só as próprias cobranças, sem campos internos', async () => {
    const { student, sid } = await enroll();
    const link = { paymentUrl: 'https://pay.example/1', pixCopyPaste: 'pix' };
    const own = await charge({ studentId: sid, gatewayChargeId: 'ext-1', ...link });
    await charge();
    const response = await student.get(chargesPath(sid));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: own.id,
        amountCents: 40000,
        dueOn: '2027-01-20',
        periodStart: null,
        periodEnd: null,
        description: 'Aula avulsa',
        status: 'pending',
        kind: 'one_off',
        paidAt: null,
        ...link,
      },
    ]);
  });

  test('Não deve oferecer pagamento de uma cobrança já paga', async () => {
    const { student, sid } = await enroll();
    await charge({ studentId: sid, status: 'paid', paymentUrl: 'https://pay.example/1' });
    const response = await student.get(chargesPath(sid));
    expect(response.body[0].paymentUrl).toBeNull();
  });

  test('Não deve mostrar as cobranças de outra matrícula', async () => {
    const { student } = await enroll();
    const response = await student.get(chargesPath(studentId));
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });
});

describe('Isolamento entre professores', () => {
  test('Deve responder 404 para os recursos de outro professor', async () => {
    const other = await signUpTeacher(context);
    const { id } = await charge();
    const { id: contractId } = await packContract();
    const responses = [
      await other.agent.post(`${API}/charges/${id}/mark-paid`).send({}),
      await other.agent.post(`${API}/charges/${id}/cancel`),
      await other.agent.get(`${API}/students/${studentId}/billing`),
      await other.agent.get(`${API}/charges?studentId=${studentId}`),
      await other.agent
        .post(`${API}/charges`)
        .send({ studentId, amountCents: 1, dueOn: '2027-01-30', description: 'x' }),
      await other.agent.post(`${API}/contracts/${contractId}/packs`).send({
        purchasedOn: '2027-01-15',
      }),
      await agent.post(`${API}/charges/${MISSING_ID}/cancel`),
    ];
    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
    const list = await other.agent.get(`${API}/charges`);
    expect(list.body.charges).toEqual([]);
    expect(await creditCount()).toBe(0);
  });
});

describe('ChargesService', () => {
  const service = () => context.app.get(ChargesService);

  test('Deve registrar uma única vez o pagamento vindo do gateway', async () => {
    const { id } = await charge({ gatewayChargeId: 'ext-1' });
    const occurredAt = new Date('2027-01-14T10:00:00Z');
    await service().markPaidFromGateway(id, { occurredAt, gateway: 'fake' });
    await service().markPaidFromGateway(id, { occurredAt: new Date(NOW), gateway: 'fake' });
    expect(await service().getById(teacherId, id)).toMatchObject({
      status: 'paid',
      paidAt: occurredAt,
    });
    expect(context.gateway.cancelCharge).not.toHaveBeenCalled();
  });

  test('Não deve reabrir uma cobrança cancelada', async () => {
    const { id } = await charge({ status: 'canceled' });
    await service().markPaidFromGateway(id, { occurredAt: new Date(NOW), gateway: 'fake' });
    expect((await service().getById(teacherId, id)).status).toBe('canceled');
  });

  test('Deve listar para lembretes e somar o valor em aberto', async () => {
    const due = await charge({ amountCents: 100, dueOn: '2027-01-18' });
    await charge({ amountCents: 200, dueOn: '2027-01-19', status: 'overdue' });
    await charge({ amountCents: 400, dueOn: '2027-01-18', status: 'paid' });
    const found = await service().listForReminders({ status: 'pending', dueOn: '2027-01-18' });
    expect(found.map((item) => item.id)).toEqual([due.id]);
    expect(await service().amountDueCents(teacherId, studentId)).toBe(300);
  });
});

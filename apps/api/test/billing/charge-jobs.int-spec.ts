import { ContractPause } from '../../src/modules/contracts/entities/contract-pause.entity';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createContract } from '../factories/contract.factory';
import { createLesson } from '../factories/lesson.factory';
import {
  chargesOf,
  createBillingApp,
  createCharge,
  generate,
  markOverdue,
  reset,
} from './billing-app';
import type { BillingApp } from './billing-app';

const FIRST_OF_FEBRUARY = '2027-02-01T09:00:00Z';

let context: BillingApp;
let teacherId: string;
let studentId: string;

beforeAll(async () => {
  context = await createBillingApp();
});

beforeEach(async () => {
  ({ teacherId, studentId } = await reset(context));
});

afterAll(async () => {
  await context.app.close();
});

const contract = (overrides: object = {}) =>
  createContract(context.dataSource, { teacherId, studentId, ...overrides });

describe('charges.generate', () => {
  test('Deve gerar exatamente uma cobrança quando executado duas vezes', async () => {
    const { id: contractId } = await contract();
    await generate(context);
    await generate(context);
    const charges = await chargesOf(context, teacherId);
    expect(charges).toEqual([
      expect.objectContaining({
        contractId,
        studentId,
        amountCents: 40000,
        dueOn: '2027-01-20',
        periodStart: '2027-01-01',
        periodEnd: '2027-01-31',
        description: 'Mensalidade janeiro/2027 — Bruno Lima',
        status: 'pending',
        collectionMode: 'offline',
        kind: 'monthly',
      }),
    ]);
  });

  test('Deve cobrar um contrato que começa no meio do mês a partir do início', async () => {
    await contract({ startsOn: '2027-01-25', billingDay: 5 });
    await generate(context, '2027-01-31T09:00:00Z');
    const charges = await chargesOf(context, teacherId);
    expect(charges).toEqual([
      expect.objectContaining({ periodStart: '2027-01-25', dueOn: '2027-01-25' }),
      expect.objectContaining({ periodStart: '2027-02-01', dueOn: '2027-02-05' }),
    ]);
  });

  test('Não deve cobrar um mês totalmente pausado', async () => {
    const { id: contractId } = await contract();
    const pause = { teacherId, contractId, fromDate: '2027-01-01', untilDate: '2027-01-31' };
    await context.dataSource.getRepository(ContractPause).save(pause);
    await generate(context);
    expect(await chargesOf(context, teacherId)).toEqual([]);
  });

  test('Não deve cobrar os meses anteriores ao cadastro de um contrato retroativo', async () => {
    await contract({ startsOn: '2025-03-01' });
    await generate(context);
    const charges = await chargesOf(context, teacherId);
    expect(charges.map((charge) => charge.periodStart)).toEqual(['2027-01-01']);
  });

  test.each([
    ['gratuito', { priceCents: 0 }],
    ['cancelado', { status: 'canceled' }],
    ['encerrado há muito tempo', { status: 'ended', endsOn: '2026-11-30' }],
  ])('Não deve cobrar um contrato %s', async (_case, overrides) => {
    await contract({ startsOn: '2026-11-01', ...overrides });
    await generate(context);
    expect(await chargesOf(context, teacherId)).toEqual([]);
  });

  test('Deve cobrar no dia 1 as aulas dadas no mês anterior, uma única vez', async () => {
    const { id: contractId } = await contract({
      type: 'per_lesson',
      priceCents: 9000,
      billingDay: null,
    });
    const lesson = (startsAt: string, overrides: object) =>
      createLesson(context.dataSource, {
        ...{ teacherId, studentId, contractId, startsAt: new Date(startsAt) },
        ...overrides,
      });
    await lesson('2027-01-04T13:00:00Z', { status: 'completed' });
    await lesson('2027-01-11T13:00:00Z', { status: 'canceled', countsAsGiven: true });
    await lesson('2027-01-18T13:00:00Z', { status: 'canceled' });
    await lesson('2027-01-25T13:00:00Z', { status: 'scheduled' });
    // 23:00 on January 31st for the teacher.
    await lesson('2027-02-01T02:00:00Z', { status: 'completed' });
    await generate(context, FIRST_OF_FEBRUARY);
    await generate(context, FIRST_OF_FEBRUARY);
    expect(await chargesOf(context, teacherId)).toEqual([
      expect.objectContaining({
        amountCents: 27000,
        dueOn: '2027-02-01',
        periodStart: '2027-01-01',
        kind: 'per_lesson',
        description: 'Aulas avulsas janeiro/2027 (3) — Bruno Lima',
      }),
    ]);
  });

  test('Deve cobrar as aulas já dadas de um contrato avulso cancelado no mês', async () => {
    const { id: contractId } = await contract({
      type: 'per_lesson',
      priceCents: 9000,
      billingDay: null,
      status: 'canceled',
      endsOn: '2027-01-10',
    });
    const owner = { teacherId, studentId, contractId, status: 'completed' as const };
    await createLesson(context.dataSource, {
      ...owner,
      startsAt: new Date('2027-01-04T13:00:00Z'),
    });
    await generate(context, FIRST_OF_FEBRUARY);
    expect(await chargesOf(context, teacherId)).toEqual([
      expect.objectContaining({ contractId, amountCents: 9000, periodStart: '2027-01-01' }),
    ]);
  });

  test('Não deve cobrar aulas avulsas fora do dia 1', async () => {
    const { id: contractId } = await contract({ type: 'per_lesson', billingDay: null });
    const owner = { teacherId, studentId, contractId, status: 'completed' as const };
    await createLesson(context.dataSource, {
      ...owner,
      startsAt: new Date('2027-01-04T13:00:00Z'),
    });
    await generate(context, '2027-02-02T09:00:00Z');
    expect(await chargesOf(context, teacherId)).toEqual([]);
  });

  test.each([
    [true, 'platform', 1],
    [false, 'offline', 0],
  ])(
    'Deve respeitar os pagamentos pela plataforma habilitados=%s',
    async (enabled, mode, enqueued) => {
      await context.dataSource
        .getRepository(Teacher)
        .update({ id: teacherId }, { platformPaymentsEnabled: enabled });
      await contract({ collectionMode: 'platform' });
      await generate(context);
      await generate(context);
      const [charge] = await chargesOf(context, teacherId);
      expect(charge!.collectionMode).toBe(mode);
      const gatewayJobs = context.jobs.jobs.filter(
        (job) => job.name === 'charges.create-at-gateway',
      );
      expect(gatewayJobs.map(({ name, data }) => ({ name, data }))).toEqual(
        Array(enqueued).fill({
          name: 'charges.create-at-gateway',
          data: { chargeId: charge!.id },
        }),
      );
    },
  );
});

describe('charges.mark-overdue', () => {
  test('Deve marcar como atrasadas só as pendentes já vencidas, de forma idempotente', async () => {
    const owner = { teacherId, studentId };
    await createCharge(context, { ...owner, dueOn: '2027-01-14' });
    await createCharge(context, { ...owner, dueOn: '2027-01-15' });
    await createCharge(context, { ...owner, dueOn: '2027-01-10', status: 'paid' });
    await markOverdue(context);
    await markOverdue(context);
    const charges = await chargesOf(context, teacherId);
    expect(charges.map(({ dueOn, status }) => [dueOn, status])).toEqual([
      ['2027-01-10', 'paid'],
      ['2027-01-14', 'overdue'],
      ['2027-01-15', 'pending'],
    ]);
  });

  test('Deve usar a data do fuso do professor', async () => {
    await createCharge(context, { teacherId, studentId, dueOn: '2027-01-14' });
    // Still January 14th in São Paulo.
    await markOverdue(context, '2027-01-15T02:00:00Z');
    const [charge] = await chargesOf(context, teacherId);
    expect(charge!.status).toBe('pending');
  });
});

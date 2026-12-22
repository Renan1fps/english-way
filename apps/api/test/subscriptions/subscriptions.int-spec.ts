import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import type { DataSource, DeepPartial } from 'typeorm';
import type { FixedClock } from '../../src/common/clock';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import { PaymentEvent } from '../../src/modules/billing/entities/payment-event.entity';
import { FakePaymentGateway } from '../../src/modules/billing/gateways/fake.gateway';
import { FULL_SYNC_JOB } from '../../src/modules/calendar/calendar-job-names';
import { CalendarConnection } from '../../src/modules/calendar/entities/calendar-connection.entity';
import { Subscription } from '../../src/modules/subscriptions/entities/subscription.entity';
import { SubscriptionsService } from '../../src/modules/subscriptions';
import { FakeSubscriptionBilling } from '../../src/modules/subscriptions/fake-subscription.billing';
import type { SubscriptionEvent } from '../../src/modules/subscriptions/subscription-billing.port';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, runJob, signIn, truncateAll } from '../utils';

const SUBSCRIPTION = '/api/v1/teacher/subscription';
const STUDENTS = '/api/v1/teacher/students';
const PROFILE = '/api/v1/teacher/profile';
const WEBHOOK = '/api/v1/webhooks/subscriptions/fake';
const WARNING = 'x-subscription-warning';
const NOW = '2027-01-15T12:00:00Z';
/** The factory teacher's trial ends on 2027-01-29 at 12:00 UTC. */
const AFTER_TRIAL = '2027-01-30T03:45:00Z';
const AFTER_GRACE = '2027-02-06T03:45:00Z';
const PERIOD_END = new Date('2027-02-15T12:00:00Z');

let app: NestExpressApplication;
let clock: FixedClock;
let dataSource: DataSource;
let billing: FakeSubscriptionBilling;
const jobs = new RecordingJobsService();

beforeAll(async () => {
  const providers = [{ provide: JobsService, useValue: jobs }];
  ({ app, clock, dataSource } = await createTestApp({ providers }));
  billing = app.get(FakeSubscriptionBilling, { strict: false });
});

beforeEach(async () => {
  await truncateAll();
  clock.set(NOW);
  jobs.jobs.length = 0;
});

afterAll(async () => {
  await app.close();
});

async function signInTeacher(overrides: DeepPartial<Teacher> = {}) {
  const user = await createUser(dataSource);
  const { id } = await createTeacher(dataSource, { ...overrides, userId: user.id });
  return { id, agent: await signIn(app, user.email) };
}

const teacherById = (id: string) => dataSource.getRepository(Teacher).findOneByOrFail({ id });
const statusOf = async (id: string) => (await teacherById(id)).subscriptionStatus;
const subscriptionOf = (teacherId: string) =>
  dataSource.getRepository(Subscription).findOneBy({ teacherId });
const events = () => dataSource.getRepository(PaymentEvent).find({ order: { createdAt: 'ASC' } });

const cancellations = () =>
  jobs.jobs.filter((job) => job.name === 'subscriptions.cancel-at-provider');
const cancelledIds = () => cancellations().map((job) => job.data);

function expireTrials(at: string) {
  clock.set(at);
  return runJob(app, 'subscriptions.expire-trials', { scheduledFor: at });
}

function activation(teacherId: string, overrides: Partial<SubscriptionEvent> = {}) {
  return billing.signWebhook({
    externalEventId: 'evt_1',
    teacherId,
    type: 'activated',
    planId: 'profissional',
    gatewaySubscriptionId: 'sub_1',
    subscriptionStartedAt: new Date('2027-01-15T11:00:00Z'),
    currentPeriodEnd: PERIOD_END,
    occurredAt: new Date('2027-01-15T11:00:00Z'),
    ...overrides,
  });
}

type Signed = ReturnType<typeof activation>;

function deliver({ headers, rawBody }: Signed, url = WEBHOOK) {
  return request(app.getHttpServer()).post(url).set(headers).send(rawBody.toString('utf8'));
}

/** Runs what the webhooks enqueued, as the worker would. */
async function processEvents() {
  for (const { name, data } of jobs.jobs) {
    if (name !== 'subscriptions.process-event') continue;
    await runJob(app, name, data as { eventId: string });
  }
}

async function receive(delivery: Signed) {
  await deliver(delivery).expect(200);
  await processEvents();
}

describe('GET /teacher/subscription', () => {
  test('Deve mostrar o período de teste e os planos', async () => {
    const { agent } = await signInTeacher();
    const { body } = await agent.get(SUBSCRIPTION).expect(200);
    expect(body).toEqual({
      status: 'trialing',
      plan: null,
      trialEndsAt: '2027-01-29T12:00:00.000Z',
      daysLeftInTrial: 14,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      studentLimit: null,
      features: ['charges', 'calendar', 'materials', 'csv_import'],
      checkoutAvailable: false,
      plans: [
        expect.objectContaining({ id: 'inicio', priceCents: 2990, studentLimit: 5 }),
        expect.objectContaining({ id: 'profissional', priceCents: 4990, studentLimit: 30 }),
        expect.objectContaining({ id: 'sem_limite', priceCents: 8990, studentLimit: null }),
      ],
    });
  });

  test('Não deve mostrar a um professor a assinatura de outro', async () => {
    const subscriber = await signInTeacher();
    await receive(activation(subscriber.id));
    const other = await signInTeacher();
    const { body } = await other.agent.get(SUBSCRIPTION).expect(200);
    expect(body).toMatchObject({ status: 'trialing', plan: null, currentPeriodEnd: null });
  });

  test('Não deve atender quem não é professor', async () => {
    const user = await createUser(dataSource);
    const agent = await signIn(app, user.email);
    const { body } = await agent.get(SUBSCRIPTION).expect(403);
    expect(body.code).toBe('NOT_A_TEACHER');
    await request(app.getHttpServer()).get(SUBSCRIPTION).expect(401);
  });
});

describe('POST /teacher/subscription/checkout', () => {
  const checkout = (agent: TestAgent, body: object) =>
    agent.post(`${SUBSCRIPTION}/checkout`).send(body);

  test('Deve devolver o link de pagamento sem mudar a assinatura', async () => {
    const { id, agent } = await signInTeacher();
    const { body } = await checkout(agent, { planId: 'profissional' }).expect(201);
    expect(body).toEqual({
      checkoutUrl: `http://localhost:3001/dev/fake-subscribe/${id}?plan=profissional`,
    });
    expect(await statusOf(id)).toBe('trialing');
    expect(await subscriptionOf(id)).toBeNull();
  });

  test('Deve permitir mudar de plano quem já assina, sem cancelar antes de pagar', async () => {
    const { id, agent } = await signInTeacher();
    await receive(activation(id));
    await checkout(agent, { planId: 'sem_limite' }).expect(201);
    expect(cancellations()).toEqual([]);
    expect(await subscriptionOf(id)).toMatchObject({ plan: 'profissional', status: 'active' });
  });

  test('Não deve abrir uma segunda assinatura para quem já assina', async () => {
    const { id, agent } = await signInTeacher();
    await receive(activation(id));
    const { body } = await checkout(agent, { planId: 'profissional' }).expect(409);
    expect(body.code).toBe('SUBSCRIPTION_ACTIVE');
  });

  test.each([
    [{ planId: 'ouro' }, 422, 'PLAN_NOT_FOUND'],
    [{}, 400, 'VALIDATION_FAILED'],
    [{ planId: 'profissional', teacherId: 'x' }, 400, 'VALIDATION_FAILED'],
  ])('Não deve aceitar %j', async (body, status, code) => {
    const { agent } = await signInTeacher();
    const response = await checkout(agent, body).expect(status);
    expect(response.body.code).toBe(code);
  });
});

describe('Mudança de plano', () => {
  const upgrade = (teacherId: string) =>
    activation(teacherId, {
      externalEventId: 'evt_2',
      planId: 'sem_limite',
      gatewaySubscriptionId: 'sub_2',
      subscriptionStartedAt: new Date('2027-01-15T11:30:00Z'),
      occurredAt: new Date('2027-01-15T11:30:00Z'),
    });

  test('Deve aplicar o novo plano e cancelar a assinatura anterior', async () => {
    const { id } = await signInTeacher();
    await receive(activation(id));
    await receive(upgrade(id));
    expect(await teacherById(id)).toMatchObject({ subscriptionPlan: 'sem_limite' });
    expect(cancelledIds()).toEqual([{ gatewaySubscriptionId: 'sub_1' }]);
  });

  test('Deve cancelar a assinatura antiga cujo evento chega depois da nova', async () => {
    const { id } = await signInTeacher();
    await receive(upgrade(id));
    await receive(activation(id, { occurredAt: new Date('2027-01-15T11:45:00Z') }));
    expect(await subscriptionOf(id)).toMatchObject({
      plan: 'sem_limite',
      gatewaySubscriptionId: 'sub_2',
    });
    expect(cancelledIds()).toEqual([{ gatewaySubscriptionId: 'sub_1' }]);
  });

  test('Deve cancelar a assinatura paga depois de a conta ser excluída', async () => {
    await receive(activation('0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11'));
    expect(cancelledIds()).toEqual([{ gatewaySubscriptionId: 'sub_1' }]);
  });

  test('Deve sincronizar o calendário quando o plano passa a incluí-lo', async () => {
    const { id } = await signInTeacher();
    await dataSource.getRepository(CalendarConnection).save({
      teacherId: id,
      refreshTokenEncrypted: 'irrelevante',
      status: 'active',
    });
    await receive(activation(id, { planId: 'inicio' }));
    const fullSyncs = () => jobs.jobs.filter((job) => job.name === FULL_SYNC_JOB);
    expect(fullSyncs()).toEqual([]);
    await receive(upgrade(id));
    expect(fullSyncs().map((job) => job.data)).toEqual([{ teacherId: id }]);
  });
});

describe('POST /teacher/subscription/cancel', () => {
  const cancel = (agent: TestAgent) => agent.post(`${SUBSCRIPTION}/cancel`);

  test('Deve cancelar no provedor e manter o acesso até o fim do período pago', async () => {
    const { id, agent } = await signInTeacher();
    await receive(activation(id));
    const { body } = await cancel(agent).expect(200);
    await cancel(agent).expect(200);
    expect(body).toMatchObject({ status: 'active', cancelAtPeriodEnd: true });
    expect(cancelledIds()).toEqual([{ gatewaySubscriptionId: 'sub_1' }]);

    // The provider confirms it as canceled right away, which must not cut what was paid.
    clock.set('2027-01-15T12:05:00Z');
    const confirmed = new Date('2027-01-15T12:01:00Z');
    await receive(
      activation(id, { externalEventId: 'evt_2', type: 'canceled', occurredAt: confirmed }),
    );
    await expireTrials('2027-02-15T03:45:00Z');
    expect(await statusOf(id)).toBe('active');
    await expireTrials('2027-02-16T03:45:00Z');
    expect(await statusOf(id)).toBe('canceled');
  });

  test('Deve manter o acesso quando o professor cancela no portal do provedor', async () => {
    const { id, agent } = await signInTeacher();
    await receive(activation(id));
    await receive(
      activation(id, {
        externalEventId: 'evt_2',
        type: 'cancel_scheduled',
        currentPeriodEnd: null,
        occurredAt: new Date('2027-01-15T11:30:00Z'),
      }),
    );
    const { body } = await agent.get(SUBSCRIPTION).expect(200);
    expect(body).toMatchObject({ status: 'active', cancelAtPeriodEnd: true });
    await agent.post(`${SUBSCRIPTION}/checkout`).send({ planId: 'profissional' }).expect(201);
  });

  test('Não deve cancelar a assinatura de outro professor', async () => {
    const subscriber = await signInTeacher();
    await receive(activation(subscriber.id));
    const other = await signInTeacher();
    const { body } = await cancel(other.agent).expect(409);
    expect(body.code).toBe('NO_ACTIVE_SUBSCRIPTION');
    expect(cancelledIds()).toEqual([]);
    expect(await subscriptionOf(subscriber.id)).toMatchObject({ canceledAt: null });
  });
});

describe('subscriptions.expire-trials', () => {
  test('Deve passar o teste vencido à carência e depois cancelar, uma vez cada', async () => {
    const { id, agent } = await signInTeacher();
    await expireTrials(AFTER_TRIAL);
    await expireTrials(AFTER_TRIAL);
    expect(await statusOf(id)).toBe('past_due');
    await expireTrials(AFTER_GRACE);
    const canceled = await teacherById(id);
    await expireTrials(AFTER_GRACE);
    expect(canceled.subscriptionStatus).toBe('canceled');
    expect(await teacherById(id)).toEqual(canceled);
    const { body } = await agent.get('/api/v1/auth/me').expect(200);
    expect(body.teacher.subscriptionStatus).toBe('canceled');
  });

  test('Não deve mexer em quem está em teste ou é assinante', async () => {
    const trialing = await signInTeacher({ trialEndsAt: new Date('2027-03-01T00:00:00Z') });
    const subscriber = await signInTeacher();
    await receive(activation(subscriber.id));
    await expireTrials(AFTER_GRACE);
    expect(await statusOf(trialing.id)).toBe('trialing');
    expect(await statusOf(subscriber.id)).toBe('active');
  });

  test('Deve cancelar a assinatura em atraso depois da carência', async () => {
    const { id } = await signInTeacher();
    await receive(activation(id));
    await receive(
      activation(id, {
        externalEventId: 'evt_2',
        type: 'payment_failed',
        currentPeriodEnd: null,
        occurredAt: PERIOD_END,
      }),
    );
    await expireTrials('2027-02-20T03:45:00Z');
    expect(await statusOf(id)).toBe('past_due');
    await expireTrials('2027-02-23T03:45:00Z');
    expect(await statusOf(id)).toBe('canceled');
    expect(await subscriptionOf(id)).toMatchObject({
      status: 'canceled',
      canceledAt: new Date('2027-02-23T03:45:00Z'),
    });
  });
});

describe('Cancelamento no provedor', () => {
  const failed = (teacherId: string) =>
    activation(teacherId, {
      externalEventId: 'evt_2',
      type: 'payment_failed',
      currentPeriodEnd: null,
      occurredAt: PERIOD_END,
    });

  test('Deve cancelar a assinatura substituída quando a nova é ativada', async () => {
    const { id } = await signInTeacher();
    await receive(activation(id));
    await receive(failed(id));
    const replacement = {
      externalEventId: 'evt_3',
      gatewaySubscriptionId: 'sub_2',
      subscriptionStartedAt: new Date('2027-02-16T12:00:00Z'),
      occurredAt: new Date('2027-02-16T12:00:00Z'),
    };
    await receive(activation(id, replacement));
    expect(cancellations().map((job) => job.data)).toEqual([{ gatewaySubscriptionId: 'sub_1' }]);

    const cancel = jest.spyOn(billing, 'cancelSubscription');
    await runJob(app, 'subscriptions.cancel-at-provider', { gatewaySubscriptionId: 'sub_1' });
    expect(cancel).toHaveBeenCalledWith('sub_1');
    cancel.mockRestore();
  });

  test('Deve cancelar no provedor quando a carência acaba', async () => {
    const { id } = await signInTeacher();
    await receive(activation(id));
    await receive(failed(id));
    await expireTrials('2027-02-23T03:45:00Z');
    expect(cancellations().map((job) => job.data)).toEqual([{ gatewaySubscriptionId: 'sub_1' }]);
  });

  test('Deve cancelar no provedor ao excluir a conta, mesmo já cancelada aqui', async () => {
    const { id } = await signInTeacher();
    await receive(activation(id));
    await receive(failed(id));
    await expireTrials('2027-02-23T03:45:00Z');
    const cancel = jest.spyOn(billing, 'cancelSubscription');

    await app.get(SubscriptionsService, { strict: false }).cancelForDeletion(id);

    expect(cancel).toHaveBeenCalledWith('sub_1');
    cancel.mockRestore();
  });
});

describe('Acesso do professor conforme a assinatura', () => {
  test.each([
    ['trialing', undefined],
    ['active', undefined],
    ['past_due', 'past_due'],
  ] as const)('Deve ler e escrever com %s', async (subscriptionStatus, warning) => {
    const { agent } = await signInTeacher({ subscriptionStatus });
    const read = await agent.get(STUDENTS).expect(200);
    const write = await agent.post(STUDENTS).send({ name: 'Carla' }).expect(201);
    expect(read.headers[WARNING]).toBe(warning);
    expect(write.headers[WARNING]).toBe(warning);
  });

  test('Deve deixar a conta cancelada somente para leitura', async () => {
    const { id, agent } = await signInTeacher({ subscriptionStatus: 'canceled' });
    await agent.get(STUDENTS).expect(200);
    await agent.get(PROFILE).expect(200);
    const created = await agent.post(STUDENTS).send({ name: 'Carla' }).expect(402);
    const updated = await agent.patch(PROFILE).send({ displayName: 'Outra' }).expect(402);
    expect(created.body.code).toBe('SUBSCRIPTION_REQUIRED');
    expect(updated.body.code).toBe('SUBSCRIPTION_REQUIRED');
    expect((await teacherById(id)).displayName).toBe('Marina Duarte');
  });

  test('Deve permitir assinar com a conta cancelada', async () => {
    const { agent } = await signInTeacher({ subscriptionStatus: 'canceled' });
    await agent.get(SUBSCRIPTION).expect(200);
    await agent.post(`${SUBSCRIPTION}/checkout`).send({ planId: 'profissional' }).expect(201);
  });

  test('Deve manter a área do aluno de um professor cancelado', async () => {
    const teacher = await createTeacher(dataSource, { subscriptionStatus: 'canceled' });
    const user = await createUser(dataSource);
    const student = await createStudent(dataSource, { teacherId: teacher.id, userId: user.id });
    const agent = await signIn(app, user.email);
    const url = `/api/v1/student/enrollments/${student.id}/overview`;
    const response = await agent.get(url).expect(200);
    expect(response.headers[WARNING]).toBeUndefined();
  });
});

describe('POST /webhooks/subscriptions/:gateway', () => {
  test('Deve ativar a assinatura uma única vez quando o webhook se repete', async () => {
    const { id, agent } = await signInTeacher({ subscriptionStatus: 'canceled' });
    const delivery = activation(id);
    await deliver(delivery).expect(200);
    await processEvents();
    await deliver(delivery).expect(200);
    expect(jobs.jobs.map((job) => job.name)).toEqual(['subscriptions.process-event']);
    const applied = await subscriptionOf(id);
    clock.set('2027-01-16T12:00:00Z');
    await processEvents();
    expect(await subscriptionOf(id)).toEqual(applied);
    expect(applied).toMatchObject({
      plan: 'profissional',
      status: 'active',
      gateway: 'fake',
      gatewaySubscriptionId: 'sub_1',
      currentPeriodEnd: PERIOD_END,
      canceledAt: null,
    });
    expect(await events()).toEqual([
      expect.objectContaining({
        gateway: 'fake:platform',
        processedAt: new Date(NOW),
        error: null,
      }),
    ]);
    const { body } = await agent.get(SUBSCRIPTION).expect(200);
    expect(body).toMatchObject({ status: 'active', plan: 'profissional', daysLeftInTrial: 0 });
    await agent.post(STUDENTS).send({ name: 'Carla' }).expect(201);
  });

  test('Deve cancelar e ignorar um evento atrasado', async () => {
    const { id } = await signInTeacher();
    await receive(activation(id));
    const canceledAt = new Date('2027-01-15T11:30:00Z');
    await receive(
      activation(id, { externalEventId: 'evt_2', type: 'canceled', occurredAt: canceledAt }),
    );
    await receive(activation(id, { externalEventId: 'evt_0' }));
    expect(await statusOf(id)).toBe('canceled');
    expect(await subscriptionOf(id)).toMatchObject({ status: 'canceled', canceledAt });
  });

  test('Não deve reativar quando o cancelamento chega antes da ativação', async () => {
    const { id } = await signInTeacher();
    const canceledAt = new Date('2027-01-15T11:30:00Z');
    await receive(
      activation(id, { externalEventId: 'evt_2', type: 'canceled', occurredAt: canceledAt }),
    );
    await receive(activation(id));
    expect(await statusOf(id)).toBe('canceled');
    expect(await subscriptionOf(id)).toMatchObject({ status: 'canceled', canceledAt });
  });

  test('Deve registrar o evento de um professor desconhecido', async () => {
    await receive(activation('0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11'));
    expect(await events()).toEqual([expect.objectContaining({ error: 'UNKNOWN_TEACHER' })]);
    expect(await dataSource.getRepository(Subscription).count()).toBe(0);
  });

  test('Não deve aceitar a assinatura das contas dos professores', async () => {
    const { id } = await signInTeacher();
    const signedByTeacherSecret = app.get(FakePaymentGateway, { strict: false }).signWebhook({
      externalEventId: 'evt_1',
      externalChargeId: 'fake_ch_1',
      type: 'paid',
      occurredAt: new Date(NOW),
    });
    const { rawBody } = activation(id);
    const forged = { rawBody, headers: signedByTeacherSecret.headers };
    const { body } = await deliver(forged).expect(401);
    expect(body.code).toBe('INVALID_SIGNATURE');
    expect(await events()).toEqual([]);
    expect(jobs.jobs).toEqual([]);
  });

  test.each([
    ['um professor inválido', { teacherId: 'abc' }],
    ['um tipo desconhecido', { type: 'other' as SubscriptionEvent['type'] }],
  ])('Não deve aceitar um evento com %s', async (_case, overrides) => {
    const { id } = await signInTeacher();
    await deliver(activation(id, overrides)).expect(401);
    expect(await events()).toEqual([]);
  });

  test('Não deve aceitar um gateway desconhecido', async () => {
    const { id } = await signInTeacher();
    await deliver(activation(id), '/api/v1/webhooks/subscriptions/outro').expect(404);
    expect(await events()).toEqual([]);
  });
});

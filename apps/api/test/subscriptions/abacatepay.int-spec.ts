import './abacatepay-env';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import { PaymentEvent } from '../../src/modules/billing/entities/payment-event.entity';
import { ABACATEPAY_FETCH } from '../../src/modules/subscriptions/abacatepay/abacatepay.client';
import { Subscription } from '../../src/modules/subscriptions/entities/subscription.entity';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, runJob, signIn, truncateAll } from '../utils';
import { abacatePayBody, abacatePayDelivery } from './abacatepay-payloads';

const SUBSCRIPTION = '/api/v1/teacher/subscription';
const WEBHOOK = '/api/v1/webhooks/subscriptions/abacatepay';
let app: NestExpressApplication;
let dataSource: DataSource;
const jobs = new RecordingJobsService();
const provider = jest.fn<Promise<Response>, [string, RequestInit]>(async () => {
  const data = { id: 'bill_1', url: 'https://app.abacatepay.com/pay/bill_1' };
  return new Response(JSON.stringify({ data, success: true, error: null }));
});

beforeAll(async () => {
  const providers = [
    { provide: JobsService, useValue: jobs },
    { provide: ABACATEPAY_FETCH, useValue: provider },
  ];
  const created = await createTestApp({ providers });
  ({ app, dataSource } = created);
  created.clock.set('2027-01-15T12:00:00Z');
});

beforeEach(async () => {
  await truncateAll();
  jobs.jobs.length = 0;
  provider.mockClear();
});

afterAll(async () => {
  await app.close();
});

async function signInTeacher() {
  const user = await createUser(dataSource);
  const { id } = await createTeacher(dataSource, { userId: user.id });
  return { id, agent: await signIn(app, user.email) };
}

function deliver({ headers, rawBody }: ReturnType<typeof abacatePayDelivery>, url = WEBHOOK) {
  return request(app.getHttpServer()).post(url).set(headers).send(rawBody.toString('utf8'));
}

async function processEvents() {
  for (const { name, data } of jobs.jobs) {
    if (name !== 'subscriptions.process-event') continue;
    await runJob(app, name, data as { eventId: string });
  }
}

test('Deve assinar de ponta a ponta: checkout, webhook repetido e plano aplicado', async () => {
  const { id, agent } = await signInTeacher();
  const before = await agent.get(SUBSCRIPTION).expect(200);
  expect(before.body.checkoutAvailable).toBe(true);
  const checkout = await agent
    .post(`${SUBSCRIPTION}/checkout`)
    .send({ planId: 'inicio' })
    .expect(201);
  expect(checkout.body.checkoutUrl).toBe('https://app.abacatepay.com/pay/bill_1');
  const { externalId } = JSON.parse(String(provider.mock.calls[0]![1].body));
  const delivery = abacatePayDelivery(abacatePayBody({ externalId }));

  await deliver(delivery).expect(200);
  await processEvents();
  await deliver(delivery).expect(200);

  expect(jobs.jobs.map((job) => job.name)).toEqual(['subscriptions.process-event']);
  expect(await dataSource.getRepository(Teacher).findOneByOrFail({ id })).toMatchObject({
    subscriptionStatus: 'active',
    subscriptionPlan: 'inicio',
  });
  expect(await dataSource.getRepository(Subscription).findOneByOrFail({ teacherId: id })).toEqual(
    expect.objectContaining({
      gateway: 'abacatepay',
      gatewaySubscriptionId: 'subs_1',
      currentPeriodEnd: new Date('2027-02-15T11:00:04.512Z'),
    }),
  );
});

test('Não deve aceitar uma entrega com o secret errado, nem guardar nada', async () => {
  const body = abacatePayBody({ externalId: 'x' });
  const { body: problem } = await deliver(abacatePayDelivery(body, 'z'.repeat(32))).expect(401);
  expect(problem.code).toBe('INVALID_SIGNATURE');
  expect(await dataSource.getRepository(PaymentEvent).count()).toBe(0);
});

test('Deve responder 200 e ignorar um evento que não muda assinatura', async () => {
  await deliver(abacatePayDelivery(abacatePayBody({ event: 'checkout.completed' }))).expect(200);
  expect(await dataSource.getRepository(PaymentEvent).count()).toBe(0);
  expect(jobs.jobs).toEqual([]);
});

test('Não deve atender o webhook do provedor falso', async () => {
  const delivery = abacatePayDelivery(abacatePayBody({}));
  await deliver(delivery, '/api/v1/webhooks/subscriptions/fake').expect(404);
});

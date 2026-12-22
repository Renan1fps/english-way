import { AppConfig } from '../../src/common/config';
import { CryptoService } from '../../src/common/crypto';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import { Charge } from '../../src/modules/billing/entities/charge.entity';
import { PaymentEvent } from '../../src/modules/billing/entities/payment-event.entity';
import { TeacherPaymentAccount } from '../../src/modules/billing/entities/teacher-payment-account.entity';
import { FakePaymentGateway } from '../../src/modules/billing/gateways/fake.gateway';
import type { GatewayEvent } from '../../src/modules/billing/payment-gateway.port';
import { Student } from '../../src/modules/students/entities/student.entity';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createUser } from '../factories/user.factory';
import { createTestApp, runJob, signIn } from '../utils';
import { API, createCharge, reset, signUpTeacher } from './billing-app';
import type { BillingApp } from './billing-app';

const ACCOUNT = `${API}/payments/account`;
const WEBHOOK = '/api/v1/webhooks/payments/fake';
const TAX_ID = '52998224725';

let context: BillingApp;
let fake: FakePaymentGateway;
let teacher: Awaited<ReturnType<typeof signUpTeacher>>;

beforeAll(async () => {
  // The real collection through the gateway, unlike the other billing suites.
  const jobs = new RecordingJobsService();
  const providers = [{ provide: JobsService, useValue: jobs }];
  const gateway = { createCharge: jest.fn(), cancelCharge: jest.fn() };
  context = { ...(await createTestApp({ providers })), jobs, gateway };
  fake = context.app.get(FakePaymentGateway);
});

beforeEach(async () => {
  teacher = await reset(context);
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await context.app.close();
});

const repository = <T extends object>(entity: new () => T) =>
  context.dataSource.getRepository(entity);

const chargeById = (id: string) => repository(Charge).findOneByOrFail({ id });

const events = () => repository(PaymentEvent).find();

const jobsNamed = (name: string) => context.jobs.jobs.filter((job) => job.name === name);

const connectAccount = () => teacher.agent.post(ACCOUNT).send({ taxId: TAX_ID });

async function givePayerData(changes: Partial<Student> = {}) {
  const taxIdEncrypted = context.app.get(CryptoService).encrypt('11144477735');
  const data = { email: 'bruno@example.com', taxIdEncrypted, ...changes };
  await repository(Student).update({ id: teacher.studentId }, data);
}

/** A platform charge that is ready to be sent to the gateway. */
async function platformCharge(overrides: Partial<Charge> = {}) {
  await connectAccount().expect(201);
  await givePayerData();
  const { teacherId, studentId } = teacher;
  const owner = { teacherId, studentId, collectionMode: 'platform' as const };
  return createCharge(context, { ...owner, ...overrides });
}

const issue = (chargeId: string) => runJob(context.app, 'charges.create-at-gateway', { chargeId });

async function issuedCharge(overrides: Partial<Charge> = {}) {
  const { id } = await platformCharge(overrides);
  await issue(id);
  return chargeById(id);
}

function delivery(charge: Charge, overrides: Partial<GatewayEvent> = {}) {
  return fake.signWebhook({
    externalEventId: 'evt_1',
    externalChargeId: charge.gatewayChargeId!,
    type: 'paid',
    occurredAt: new Date('2027-01-15T11:00:00Z'),
    ...overrides,
  });
}

function send({ headers, rawBody }: ReturnType<typeof delivery>, url = WEBHOOK) {
  return teacher.agent.post(url).set(headers).send(rawBody.toString('utf8'));
}

/** Runs what the webhooks enqueued, as the worker would. */
async function processEvents() {
  for (const { data } of jobsNamed('payments.process-event')) {
    await runJob(context.app, 'payments.process-event', data as { eventId: string });
  }
}

describe('POST /teacher/payments/account', () => {
  test('Deve criar a conta ativa e habilitar os pagamentos pela plataforma', async () => {
    const { body } = await connectAccount().expect(201);
    expect(body).toEqual({
      gateway: 'fake',
      available: false,
      status: 'active',
      platformPaymentsEnabled: true,
      onboardingUrl: null,
    });
    const [account] = await repository(TeacherPaymentAccount).find();
    expect(account).toEqual(
      expect.objectContaining({
        teacherId: teacher.teacherId,
        externalAccountId: expect.stringMatching(/^fake_acc_/),
        credentialsEncrypted: null,
      }),
    );
    const read = await teacher.agent.get(ACCOUNT).expect(200);
    expect(read.body).toEqual(body);
  });

  test('Não deve habilitar os pagamentos enquanto a conta estiver pendente', async () => {
    const onboardingUrl = 'https://provider.example/onboarding';
    jest
      .spyOn(fake, 'createTeacherAccount')
      .mockResolvedValue({ externalAccountId: 'acc_1', onboardingUrl });
    const { body } = await connectAccount().expect(201);
    expect(body).toEqual(
      expect.objectContaining({ status: 'pending', platformPaymentsEnabled: false, onboardingUrl }),
    );
    const found = await repository(Teacher).findOneByOrFail({ id: teacher.teacherId });
    expect(found.platformPaymentsEnabled).toBe(false);
  });

  test('Não deve criar uma segunda conta', async () => {
    await connectAccount().expect(201);
    const { body } = await connectAccount().expect(409);
    expect(body.code).toBe('PAYMENT_ACCOUNT_EXISTS');
  });

  test('Não deve aceitar um CPF inválido', async () => {
    const { body } = await teacher.agent.post(ACCOUNT).send({ taxId: '123' }).expect(400);
    expect(body.code).toBe('VALIDATION_FAILED');
  });

  test('Não deve criar contas com os pagamentos desligados na plataforma', async () => {
    jest.spyOn(context.app.get(AppConfig), 'platformPaymentsEnabled', 'get').mockReturnValue(false);
    const { body } = await connectAccount().expect(422);
    expect(body.code).toBe('PLATFORM_PAYMENTS_DISABLED');
    expect(await repository(TeacherPaymentAccount).count()).toBe(0);
  });

  test('Deve responder 503 quando o provedor não responde', async () => {
    jest.spyOn(fake, 'createTeacherAccount').mockRejectedValue(new Error('timeout'));
    const { body } = await connectAccount().expect(503);
    expect(body.code).toBe('GATEWAY_UNAVAILABLE');
  });

  test('Não deve mostrar a outro professor a conta de um professor', async () => {
    jest.replaceProperty(fake, 'name', 'provider' as 'fake');
    await connectAccount().expect(201);
    const other = await signUpTeacher(context);
    const { body } = await other.agent.get(ACCOUNT).expect(404);
    expect(body.code).toBe('NOT_FOUND');
  });

  test.each([
    ['o gateway é o de teste', true],
    ['os pagamentos estão desligados na plataforma', false],
  ])('Deve dizer que os pagamentos estão indisponíveis quando %s', async (_case, enabled) => {
    jest
      .spyOn(context.app.get(AppConfig), 'platformPaymentsEnabled', 'get')
      .mockReturnValue(enabled);
    if (!enabled) jest.replaceProperty(fake, 'name', 'provider' as 'fake');

    const { body } = await teacher.agent.get(ACCOUNT).expect(200);

    expect(body).toMatchObject({ available: false, status: null, platformPaymentsEnabled: false });
  });

  test('Deve oferecer a conta quando há um provedor de verdade', async () => {
    jest.replaceProperty(fake, 'name', 'provider' as 'fake');
    await connectAccount().expect(201);
    const { body } = await teacher.agent.get(ACCOUNT).expect(200);
    expect(body).toMatchObject({ available: true, status: 'active' });
  });
});

describe('charges.create-at-gateway', () => {
  test('Deve gravar o link de pagamento uma única vez', async () => {
    const createCharge = jest.spyOn(fake, 'createCharge');
    const charge = await issuedCharge();
    await issue(charge.id);
    expect(createCharge).toHaveBeenCalledTimes(1);
    expect(createCharge).toHaveBeenCalledWith(
      expect.objectContaining({
        chargeId: charge.id,
        amountCents: 40000,
        methods: ['pix', 'card'],
        payer: { name: 'Bruno Lima', email: 'bruno@example.com', taxId: '11144477735' },
        platformFeeCents: 0,
      }),
    );
    expect(charge).toEqual(
      expect.objectContaining({
        gateway: 'fake',
        gatewayChargeId: `fake_ch_${charge.id}`,
        paymentUrl: `http://localhost:3001/dev/fake-pay/fake_ch_${charge.id}`,
        pixCopyPaste: `fake-pix-fake_ch_${charge.id}`,
        gatewayError: null,
      }),
    );
  });

  test.each([
    ['PAYER_TAX_ID_MISSING', { taxIdEncrypted: null }],
    ['PAYER_EMAIL_MISSING', { email: null }],
  ])('Deve mostrar ao professor o erro %s', async (gatewayError, missing) => {
    const { id } = await platformCharge();
    await givePayerData(missing);
    await issue(id);
    const { body } = await teacher.agent.get(`${API}/charges`).expect(200);
    expect(body.charges).toEqual([expect.objectContaining({ id, gatewayError, paymentUrl: null })]);
  });

  test('Deve apontar a falta da conta de pagamento', async () => {
    const charge = await platformCharge();
    await repository(TeacherPaymentAccount).delete({ teacherId: teacher.teacherId });
    await issue(charge.id);
    expect((await chargeById(charge.id)).gatewayError).toBe('PAYMENT_ACCOUNT_MISSING');
  });

  test('Deve tentar quatro vezes, registrar a falha e deixar o job repetir', async () => {
    const { id } = await platformCharge();
    const createCharge = jest.spyOn(fake, 'createCharge').mockRejectedValue(new Error('fora'));
    await expect(issue(id)).rejects.toThrow('fora');
    expect(createCharge).toHaveBeenCalledTimes(4);
    expect((await chargeById(id)).gatewayError).toBe('GATEWAY_UNAVAILABLE');
    createCharge.mockRestore();
    await issue(id);
    expect(await chargeById(id)).toEqual(
      expect.objectContaining({ gatewayChargeId: `fake_ch_${id}`, gatewayError: null }),
    );
  });

  test('Deve cancelar no gateway a cobrança quitada durante a chamada', async () => {
    const { id } = await platformCharge();
    const create = fake.createCharge.bind(fake);
    jest.spyOn(fake, 'createCharge').mockImplementation(async (input) => {
      await teacher.agent.post(`${API}/charges/${id}/mark-paid`).send({}).expect(200);
      return create(input);
    });
    await issue(id);
    expect((await chargeById(id)).paymentUrl).toBeNull();
    expect(jobsNamed('payments.cancel-at-gateway')).toEqual([
      expect.objectContaining({ data: { gateway: 'fake', externalChargeId: `fake_ch_${id}` } }),
    ]);
  });

  test.each([
    ['na plataforma inteira', 'global'],
    ['para o professor', 'teacher'],
  ])('Deve cobrar por fora com os pagamentos desligados %s', async (_case, flag) => {
    const { id } = await platformCharge();
    if (flag === 'global') {
      const config = context.app.get(AppConfig);
      jest.spyOn(config, 'platformPaymentsEnabled', 'get').mockReturnValue(false);
    } else {
      const teachers = repository(Teacher);
      await teachers.update({ id: teacher.teacherId }, { platformPaymentsEnabled: false });
    }
    const createCharge = jest.spyOn(fake, 'createCharge');
    await issue(id);
    expect(createCharge).not.toHaveBeenCalled();
    expect((await chargeById(id)).collectionMode).toBe('offline');
  });

  test('Não deve enfileirar o envio com os pagamentos desligados na plataforma', async () => {
    await connectAccount().expect(201);
    jest.spyOn(context.app.get(AppConfig), 'platformPaymentsEnabled', 'get').mockReturnValue(false);
    const { body } = await teacher.agent
      .post(`${API}/charges`)
      .send({
        studentId: teacher.studentId,
        amountCents: 5000,
        dueOn: '2027-01-20',
        description: 'Material',
        collectionMode: 'platform',
      })
      .expect(201);
    expect(body.collectionMode).toBe('offline');
    expect(jobsNamed('charges.create-at-gateway')).toEqual([]);
  });
});

describe('Links do gateway de teste', () => {
  test('Não deve oferecer ao professor nem ao aluno um link que não existe', async () => {
    const charge = await issuedCharge();
    const user = await createUser(context.dataSource);
    await repository(Student).update({ id: teacher.studentId }, { userId: user.id });
    const student = await signIn(context.app, user.email);

    const own = await teacher.agent.get(`${API}/charges`).expect(200);
    const url = `/api/v1/student/enrollments/${teacher.studentId}/charges`;
    const seen = await student.get(url).expect(200);

    const hidden = { id: charge.id, paymentUrl: null, pixCopyPaste: null };
    expect(own.body.charges).toEqual([expect.objectContaining(hidden)]);
    expect(seen.body).toEqual([expect.objectContaining(hidden)]);
  });
});

describe('Cobrança quitada fora da plataforma', () => {
  test('Deve cancelar a cobrança no gateway', async () => {
    const charge = await issuedCharge();
    await teacher.agent.post(`${API}/charges/${charge.id}/mark-paid`).send({}).expect(200);
    const [job] = jobsNamed('payments.cancel-at-gateway');
    const data = { gateway: 'fake', externalChargeId: charge.gatewayChargeId! };
    expect(job!.data).toEqual(data);
    const cancelCharge = jest.spyOn(fake, 'cancelCharge');
    await runJob(context.app, 'payments.cancel-at-gateway', data);
    expect(cancelCharge).toHaveBeenCalledWith(charge.gatewayChargeId);
  });

  test('Não deve mudar quem pagou quando o gateway também confirma', async () => {
    const charge = await issuedCharge();
    await teacher.agent.post(`${API}/charges/${charge.id}/mark-paid`).send({}).expect(200);
    await send(delivery(charge)).expect(200);
    await processEvents();
    expect((await chargeById(charge.id)).paidVia).toBe('offline');
  });
});

describe('POST /webhooks/payments/:gateway', () => {
  test('Deve aplicar o pagamento exatamente uma vez quando o webhook se repete', async () => {
    const charge = await issuedCharge();
    const paid = delivery(charge);
    await send(paid).expect(200);
    await processEvents();
    await send(paid).expect(200);
    expect(jobsNamed('payments.process-event')).toHaveLength(1);
    const applied = await chargeById(charge.id);
    const [event] = await events();
    context.clock.set('2027-01-16T12:00:00Z');
    await processEvents();
    expect(applied).toEqual(
      expect.objectContaining({
        status: 'paid',
        paidVia: 'platform',
        paidAt: new Date('2027-01-15T11:00:00Z'),
      }),
    );
    expect(await chargeById(charge.id)).toEqual(applied);
    expect(await events()).toEqual([event]);
    expect(event!.processedAt).not.toBeNull();
    expect(jobsNamed('payments.cancel-at-gateway')).toEqual([]);
  });

  test('Não deve guardar nada de um webhook com assinatura inválida', async () => {
    const charge = await issuedCharge();
    const { rawBody } = delivery(charge);
    const forged = { rawBody, headers: { 'content-type': 'application/json' } };
    const { body } = await send(forged).expect(401);
    expect(body.code).toBe('INVALID_SIGNATURE');
    expect(await events()).toEqual([]);
    expect(jobsNamed('payments.process-event')).toEqual([]);
  });

  test('Não deve aceitar um gateway desconhecido', async () => {
    const charge = await issuedCharge();
    await send(delivery(charge), '/api/v1/webhooks/payments/outro').expect(404);
    expect(await events()).toEqual([]);
  });

  test('Deve manter pendente o evento de uma cobrança desconhecida, para repetir', async () => {
    const charge = await issuedCharge();
    const unknown = delivery(charge, { externalChargeId: 'fake_ch_outra' });
    await send(unknown).expect(200);
    await expect(processEvents()).rejects.toThrow('UNKNOWN_CHARGE');
    await send(unknown).expect(200);

    const [event] = await events();
    expect(event).toMatchObject({ error: 'UNKNOWN_CHARGE', processedAt: null });
    const job = { data: { eventId: event!.id }, options: { singletonKey: event!.id } };
    expect(jobsNamed('payments.process-event')).toMatchObject([job, job]);
    expect((await chargeById(charge.id)).status).toBe('pending');
  });

  test('Deve aplicar o pagamento que chegou antes de o link ser gravado', async () => {
    const { id } = await platformCharge();
    const externalChargeId = `fake_ch_${id}`;
    const early = delivery(await chargeById(id), { externalChargeId });
    await send(early).expect(200);
    await expect(processEvents()).rejects.toThrow('UNKNOWN_CHARGE');
    context.jobs.jobs.length = 0;

    await issue(id);
    await processEvents();

    expect(await chargeById(id)).toMatchObject({ status: 'paid', paidVia: 'platform' });
    expect(await events()).toEqual([expect.objectContaining({ error: null })]);
  });

  test('Deve voltar à cobrança por fora quando o gateway cancela', async () => {
    const charge = await issuedCharge({ status: 'overdue' });
    await send(delivery(charge, { type: 'canceled' })).expect(200);
    await processEvents();
    expect(await chargeById(charge.id)).toEqual(
      expect.objectContaining({
        status: 'overdue',
        collectionMode: 'offline',
        gateway: null,
        gatewayChargeId: null,
        paymentUrl: null,
        pixCopyPaste: null,
      }),
    );
  });

  test('Deve manter paga a cobrança estornada no gateway', async () => {
    const charge = await issuedCharge();
    await send(delivery(charge)).expect(200);
    await send(delivery(charge, { externalEventId: 'evt_2', type: 'refunded' })).expect(200);
    await processEvents();
    expect((await chargeById(charge.id)).status).toBe('paid');
    expect((await events()).map((event) => event.processedAt)).not.toContain(null);
  });
});

describe('POST /dev/fake-gateway/charges/:externalChargeId/pay', () => {
  const pay = (charge: Charge) =>
    teacher.agent.post(`/api/v1/dev/fake-gateway/charges/${charge.gatewayChargeId}/pay`);

  test('Deve entregar um webhook assinado que quita a cobrança', async () => {
    const charge = await issuedCharge();
    await pay(charge).expect(204);
    await pay(charge).expect(204);
    expect(await events()).toHaveLength(1);
    await processEvents();
    expect((await chargeById(charge.id)).status).toBe('paid');
  });

  test('Não deve existir em produção', async () => {
    const charge = await issuedCharge();
    jest.spyOn(context.app.get(AppConfig), 'isProduction', 'get').mockReturnValue(true);
    await pay(charge).expect(404);
    expect(await events()).toEqual([]);
  });
});

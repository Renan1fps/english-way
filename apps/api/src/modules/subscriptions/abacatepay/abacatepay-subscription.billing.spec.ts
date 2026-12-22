import { createHmac } from 'node:crypto';
import {
  abacatePayBody,
  abacatePayDelivery,
  WEBHOOK_SECRET,
} from '../../../../test/subscriptions/abacatepay-payloads';
import type { AbacatePayEvent } from '../../../../test/subscriptions/abacatepay-payloads';
import { findPlan } from '../../teachers';
import { AbacatePaySubscriptionBilling } from './abacatepay-subscription.billing';
import { toExternalId } from './external-id';
import { ABACATEPAY_PUBLIC_KEY, SIGNATURE_HEADER } from './webhook-signature';

const TEACHER_ID = '0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11';
const EXTERNAL_ID = `teacherhub:${TEACHER_ID}:profissional:nonce`;

const fetchFake = jest.fn<Promise<Response>, [string, RequestInit]>();
const billing = new AbacatePaySubscriptionBilling(
  {
    apiKey: 'abc_dev_key',
    webhookSecret: WEBHOOK_SECRET,
    methods: ['CARD'],
    productIds: { inicio: 'prod_i', profissional: 'prod_p', sem_limite: 'prod_s' },
    appUrl: 'https://app.test',
  },
  fetchFake as unknown as typeof fetch,
);

function answer(body: object, status = 200) {
  fetchFake.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

const ok = (data: object) => answer({ data, success: true, error: null });
const refuse = (error: string, status = 400) =>
  answer({ data: null, success: false, error }, status);

function parse(event: AbacatePayEvent) {
  const body = abacatePayBody({ externalId: EXTERNAL_ID, ...event });
  const { headers, rawBody } = abacatePayDelivery(body);
  return billing.parseWebhook(headers, rawBody);
}

beforeEach(() => fetchFake.mockReset());

describe('createCheckout', () => {
  const input = { teacherId: TEACHER_ID, email: 'm@exemplo.com', plan: findPlan('profissional')! };

  test('Deve abrir o checkout do produto do plano e devolver o link', async () => {
    ok({ id: 'bill_1', url: 'https://app.abacatepay.com/pay/bill_1' });
    const result = await billing.createCheckout(input);
    expect(result).toEqual({ checkoutUrl: 'https://app.abacatepay.com/pay/bill_1' });
    const [url, init] = fetchFake.mock.calls[0]!;
    expect(url).toBe('https://api.abacatepay.com/v2/subscriptions/create');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ authorization: 'Bearer abc_dev_key' });
    expect(JSON.parse(String(init.body))).toEqual({
      items: [{ id: 'prod_p', quantity: 1 }],
      methods: ['CARD'],
      externalId: expect.stringMatching(`^teacherhub:${TEACHER_ID}:profissional:[0-9a-f-]{36}$`),
      completionUrl: 'https://app.test/app/assinatura?pagamento=ok',
      returnUrl: 'https://app.test/app/assinatura',
      retryPolicy: { maxRetry: 3, retryEvery: 2 },
    });
  });

  test('Deve usar um externalId novo a cada checkout', () => {
    const reference = { teacherId: TEACHER_ID, planId: 'inicio' as const };
    expect(toExternalId(reference, 'a')).not.toBe(toExternalId(reference, 'b'));
  });

  test.each([
    ['a recusa', () => refuse('No products found')],
    ['um erro sem JSON', () => fetchFake.mockResolvedValueOnce(new Response('x', { status: 502 }))],
    ['a resposta sem url', () => ok({ id: 'bill_1' })],
    ['a queda da rede', () => fetchFake.mockRejectedValueOnce(new Error('offline'))],
  ])('Deve responder PAYMENT_PROVIDER_UNAVAILABLE para %s', async (_case, arrange) => {
    arrange();
    await expect(billing.createCheckout(input)).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_UNAVAILABLE',
    });
  });
});

describe('cancelSubscription', () => {
  test('Deve cancelar pelo id', async () => {
    ok({ id: 'subs_1', status: 'CANCELLED' });
    await billing.cancelSubscription('subs_1');
    const [url, init] = fetchFake.mock.calls[0]!;
    expect(url).toBe('https://api.abacatepay.com/v2/subscriptions/cancel');
    expect(JSON.parse(String(init.body))).toEqual({ id: 'subs_1' });
  });

  test.each(['Subscription not found', "Subscription doesn't exists or not active."])(
    'Deve aceitar como cancelada a resposta "%s"',
    async (message) => {
      refuse(message);
      await expect(billing.cancelSubscription('subs_1')).resolves.toBeUndefined();
    },
  );

  test('Deve falhar, para o job repetir, em um erro do provedor', async () => {
    refuse('Too many requests', 429);
    await expect(billing.cancelSubscription('subs_1')).rejects.toThrow('429');
  });
});

describe('parseWebhook', () => {
  test.each(['subscription.completed', 'subscription.renewed', 'subscription.trial_started'])(
    'Deve ler %s como ativação, paga até um mês depois',
    (event) => {
      expect(parse({ event })).toEqual({
        externalEventId: 'log_1',
        teacherId: TEACHER_ID,
        planId: 'profissional',
        type: 'activated',
        gatewaySubscriptionId: 'subs_1',
        subscriptionStartedAt: new Date('2027-01-15T11:00:00.000Z'),
        occurredAt: new Date('2027-01-15T11:00:04.512Z'),
        currentPeriodEnd: new Date('2027-02-15T11:00:04.512Z'),
      });
    },
  );

  test('Deve ler uma falha de pagamento sem mexer no período', () => {
    expect(parse({ event: 'subscription.payment_failed' })).toMatchObject({
      type: 'payment_failed',
      currentPeriodEnd: null,
    });
  });

  const canceledAt = '2027-01-20T10:00:00.000Z';

  test.each([
    ['feito por nós', { cancelPolicy: 'NOW' }, 'canceled'],
    ['do portal do cliente', { cancelPolicy: 'NEXT_CYCLE' }, 'cancel_scheduled'],
    [
      'por tentativas esgotadas',
      { cancelPolicy: 'NOW', cancelledDueTo: 'max_payment_retries_exceeded' },
      'payment_failed',
    ],
  ])('Deve ler o cancelamento %s', (_case, fields, type) => {
    const subscription = { status: 'CANCELLED', canceledAt, ...fields };
    expect(parse({ event: 'subscription.cancelled', subscription })).toMatchObject({
      type,
      occurredAt: new Date(canceledAt),
    });
  });

  test.each<[string, AbacatePayEvent]>([
    ['o checkout pago', { event: 'checkout.completed' }],
    ['a troca de plano', { event: 'subscription.plan_changed' }],
    ['um checkout de fora', { externalId: 'assinatura-789' }],
    ['um professor inválido', { externalId: 'teacherhub:abc:inicio:n' }],
    ['um plano desconhecido', { externalId: `teacherhub:${TEACHER_ID}:ouro:n` }],
    ['sem datas', { startedAt: 'ontem' }],
  ])('Deve aceitar e ignorar %s', (_case, event) => {
    expect(parse(event)).toBeNull();
  });

  const body = abacatePayBody({ externalId: EXTERNAL_ID });
  const genuine = abacatePayDelivery(body);

  test.each([
    ['o secret errado', abacatePayDelivery(body, 'x'.repeat(32))],
    ['sem cabeçalhos', { headers: {}, rawBody: genuine.rawBody }],
    ['o corpo alterado', { ...genuine, rawBody: Buffer.from(`${genuine.rawBody} `) }],
    [
      'a assinatura feita com o secret',
      {
        rawBody: genuine.rawBody,
        headers: {
          ...genuine.headers,
          [SIGNATURE_HEADER]: createHmac('sha256', WEBHOOK_SECRET)
            .update(genuine.rawBody)
            .digest('base64'),
        },
      },
    ],
  ])('Não deve aceitar %s', (_case, { headers, rawBody }) => {
    expect(() => billing.parseWebhook(headers, rawBody)).toThrow('Invalid webhook signature');
  });

  test('Deve assinar com a chave pública publicada pela AbacatePay', () => {
    expect(ABACATEPAY_PUBLIC_KEY).toMatch(/^t9dXRh.{250}$/);
  });
});

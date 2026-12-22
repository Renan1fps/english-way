import type { GatewayEvent, PaymentGateway } from '../../src/modules/billing';

export type GatewayUnderTest = {
  gateway: PaymentGateway;
  /** A delivery of the event as the provider would send it, signature included. */
  deliver: (event: GatewayEvent) => { headers: Record<string, string>; rawBody: Buffer };
};

const account = {
  teacherId: '6f1c1d0e-0000-4000-8000-000000000001',
  name: 'Marina Duarte',
  email: 'marina@example.com',
  taxId: '52998224725',
};

const chargeInput = (externalAccountId: string, chargeId: string) => ({
  externalAccountId,
  chargeId,
  amountCents: 40000,
  dueOn: '2027-01-20',
  methods: ['pix', 'card'] as ('pix' | 'card')[],
  payer: { name: 'Bruno Lima', email: 'bruno@example.com', taxId: '11144477735' },
  platformFeeCents: 0,
});

const CHARGE_ID = '6f1c1d0e-0000-4000-8000-000000000002';

const PAID: GatewayEvent = {
  externalEventId: 'evt_1',
  externalChargeId: 'ch_1',
  type: 'paid',
  occurredAt: new Date('2027-01-15T12:00:00Z'),
};

/** What every `PaymentGateway` adapter must do. Call it from the adapter's suite. */
export function describeGatewayContract(factory: () => GatewayUnderTest): void {
  describe('Contrato de PaymentGateway', () => {
    let subject: GatewayUnderTest;

    beforeEach(() => {
      subject = factory();
    });

    const issue = async (chargeId: string) => {
      const { externalAccountId } = await subject.gateway.createTeacherAccount(account);
      return subject.gateway.createCharge(chargeInput(externalAccountId, chargeId));
    };

    test('Deve ter um nome e criar a conta do professor', async () => {
      const created = await subject.gateway.createTeacherAccount(account);
      expect(subject.gateway.name).toBeTruthy();
      expect(created.externalAccountId).toBeTruthy();
    });

    test('Deve criar uma cobrança com link de pagamento', async () => {
      const charge = await issue(CHARGE_ID);
      expect(charge.externalChargeId).toBeTruthy();
      expect(new URL(charge.paymentUrl).protocol).toMatch(/^https?:$/);
    });

    test('Não deve criar outra cobrança ao repetir o mesmo chargeId', async () => {
      const first = await issue(CHARGE_ID);
      const second = await issue(CHARGE_ID);
      expect(second.externalChargeId).toBe(first.externalChargeId);
    });

    test('Deve cancelar uma cobrança, mesmo mais de uma vez', async () => {
      const { externalChargeId } = await issue(CHARGE_ID);
      await subject.gateway.cancelCharge(externalChargeId);
      await expect(subject.gateway.cancelCharge(externalChargeId)).resolves.toBeUndefined();
    });

    test.each(['paid', 'refunded', 'canceled'] as const)(
      'Deve ler um webhook assinado do tipo %s',
      (type) => {
        const event = { ...PAID, type };
        const { headers, rawBody } = subject.deliver(event);
        expect(subject.gateway.parseWebhook(headers, rawBody)).toEqual(event);
      },
    );

    test('Não deve aceitar um corpo alterado depois de assinado', () => {
      const { headers, rawBody } = subject.deliver(PAID);
      const tampered = Buffer.from(rawBody.toString('utf8').replace('ch_1', 'ch_2'));
      expect(() => subject.gateway.parseWebhook(headers, tampered)).toThrow();
    });

    test('Não deve aceitar uma entrega sem assinatura', () => {
      const { rawBody } = subject.deliver(PAID);
      expect(() => subject.gateway.parseWebhook({}, rawBody)).toThrow();
    });
  });
}

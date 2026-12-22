import { mock } from 'jest-mock-extended';
import { describeGatewayContract } from '../../../../test/billing/gateway-contract';
import type { AppConfig } from '../../../common/config';
import { FakePaymentGateway } from './fake.gateway';

const config = (fakeGatewaySecret?: string) =>
  mock<AppConfig>({ appUrl: 'http://localhost:3001', fakeGatewaySecret });

const EVENT = {
  externalEventId: 'evt_1',
  externalChargeId: 'ch_1',
  type: 'paid' as const,
  occurredAt: new Date('2027-01-15T12:00:00Z'),
};

describe('FakePaymentGateway', () => {
  describeGatewayContract(() => {
    const gateway = new FakePaymentGateway(config('segredo'));
    return { gateway, deliver: (event) => gateway.signWebhook(event) };
  });

  test('Deve gerar ids previsíveis e o link da página de pagamento', async () => {
    const gateway = new FakePaymentGateway(config('segredo'));
    const charge = await gateway.createCharge({ chargeId: 'abc' } as never);
    expect(charge).toEqual({
      externalChargeId: 'fake_ch_abc',
      paymentUrl: 'http://localhost:3001/dev/fake-pay/fake_ch_abc',
      pixCopyPaste: 'fake-pix-fake_ch_abc',
    });
  });

  test('Não deve aceitar a assinatura feita com outro segredo', () => {
    const { headers, rawBody } = new FakePaymentGateway(config('outro')).signWebhook(EVENT);
    const gateway = new FakePaymentGateway(config('segredo'));
    expect(() => gateway.parseWebhook(headers, rawBody)).toThrow('signature');
  });

  test('Não deve aceitar, sem segredo configurado, o que outra instância assinou', () => {
    const { headers, rawBody } = new FakePaymentGateway(config()).signWebhook(EVENT);
    expect(() => new FakePaymentGateway(config()).parseWebhook(headers, rawBody)).toThrow();
  });

  test('Não deve aceitar um tipo de evento desconhecido, mesmo assinado', () => {
    const gateway = new FakePaymentGateway(config('segredo'));
    const { headers, rawBody } = gateway.signWebhook({ ...EVENT, type: 'expired' as never });
    expect(() => gateway.parseWebhook(headers, rawBody)).toThrow('body');
  });
});

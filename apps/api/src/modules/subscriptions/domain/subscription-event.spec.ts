import { applySubscriptionEvent } from './subscription-event';
import type { SubscriptionChange, SubscriptionState } from './subscription-event';

const JAN = new Date('2027-01-15T12:00:00Z');
const FEB = new Date('2027-02-15T12:00:00Z');
const MAR = new Date('2027-03-15T12:00:00Z');

const active: SubscriptionState = {
  plan: 'mensal',
  status: 'active',
  currentPeriodEnd: FEB,
  gatewaySubscriptionId: 'sub_1',
  canceledAt: null,
  lastEventAt: JAN,
};

function event(overrides: Partial<SubscriptionChange>): SubscriptionChange {
  return {
    type: 'activated',
    planId: 'mensal',
    gatewaySubscriptionId: 'sub_1',
    currentPeriodEnd: MAR,
    occurredAt: FEB,
    ...overrides,
  };
}

test('Deve ativar a primeira assinatura', () => {
  const next = applySubscriptionEvent(null, event({ occurredAt: JAN, currentPeriodEnd: FEB }));
  expect(next).toEqual(active);
});

test('Deve reativar uma assinatura cancelada', () => {
  const canceled = { ...active, status: 'canceled' as const, canceledAt: JAN };
  const next = applySubscriptionEvent(canceled, event({ gatewaySubscriptionId: 'sub_2' }));
  expect(next).toMatchObject({ status: 'active', gatewaySubscriptionId: 'sub_2' });
  expect(next?.canceledAt).toBeNull();
});

test('Deve deixar em atraso quando o pagamento falha', () => {
  const failed = event({ type: 'payment_failed', currentPeriodEnd: null });
  const next = applySubscriptionEvent(active, failed);
  expect(next).toEqual({ ...active, status: 'past_due', lastEventAt: FEB });
});

test('Deve usar o momento da falha quando não há fim de período', () => {
  const current = { ...active, currentPeriodEnd: null };
  const failed = event({ type: 'payment_failed', currentPeriodEnd: null });
  expect(applySubscriptionEvent(current, failed)?.currentPeriodEnd).toEqual(FEB);
});

test('Deve cancelar a assinatura', () => {
  const next = applySubscriptionEvent(active, event({ type: 'canceled' }));
  expect(next).toMatchObject({ status: 'canceled', canceledAt: FEB, currentPeriodEnd: FEB });
});

test('Deve guardar o cancelamento que chega antes da ativação', () => {
  const next = applySubscriptionEvent(null, event({ type: 'canceled' }));
  expect(next).toMatchObject({ status: 'canceled', canceledAt: FEB, lastEventAt: FEB });
  expect(applySubscriptionEvent(next, event({ occurredAt: JAN }))).toBeNull();
});

test.each([
  ['um evento atrasado', active, event({ occurredAt: new Date('2027-01-01T00:00:00Z') })],
  ['uma falha sem assinatura', null, event({ type: 'payment_failed' })],
  [
    'o cancelamento de outra assinatura',
    active,
    event({ type: 'canceled', gatewaySubscriptionId: 'sub_0' }),
  ],
  [
    'uma falha depois do cancelamento',
    { ...active, status: 'canceled' as const },
    event({ type: 'payment_failed' }),
  ],
])('Não deve aplicar %s', (_case, current, change) => {
  expect(applySubscriptionEvent(current, change)).toBeNull();
});

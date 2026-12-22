import { applySubscriptionEvent } from './subscription-event';
import type { SubscriptionChange, SubscriptionState } from './subscription-event';

const JAN = new Date('2027-01-15T12:00:00Z');
const FEB = new Date('2027-02-15T12:00:00Z');
const MAR = new Date('2027-03-15T12:00:00Z');

const active: SubscriptionState = {
  plan: 'inicio',
  status: 'active',
  currentPeriodEnd: FEB,
  gatewaySubscriptionId: 'sub_1',
  gatewaySubscriptionStartedAt: JAN,
  canceledAt: null,
  lastEventAt: JAN,
};

const canceled: SubscriptionState = { ...active, status: 'canceled', canceledAt: JAN };

function event(overrides: Partial<SubscriptionChange>): SubscriptionChange {
  return {
    type: 'activated',
    planId: 'inicio',
    gatewaySubscriptionId: 'sub_1',
    subscriptionStartedAt: JAN,
    currentPeriodEnd: MAR,
    occurredAt: FEB,
    ...overrides,
  };
}

function stateAfter(current: SubscriptionState | null, change: SubscriptionChange) {
  const outcome = applySubscriptionEvent(current, change);
  if (outcome.kind !== 'apply') throw new Error(`Expected a change, got ${outcome.kind}`);
  return outcome.state;
}

test('Deve ativar a primeira assinatura', () => {
  const first = event({ occurredAt: JAN, currentPeriodEnd: FEB });
  expect(stateAfter(null, first)).toEqual(active);
});

test('Deve substituir a assinatura por uma mais nova e mandar cancelar a antiga', () => {
  const upgrade = event({
    planId: 'profissional',
    gatewaySubscriptionId: 'sub_2',
    subscriptionStartedAt: FEB,
  });
  expect(applySubscriptionEvent(active, upgrade)).toMatchObject({
    kind: 'apply',
    replaced: 'sub_1',
    state: { plan: 'profissional', gatewaySubscriptionId: 'sub_2' },
  });
});

test('Deve substituir mesmo que a nova ativação chegue depois de um evento da antiga', () => {
  const renewed = { ...active, lastEventAt: MAR };
  const upgrade = event({ gatewaySubscriptionId: 'sub_2', subscriptionStartedAt: FEB });
  expect(applySubscriptionEvent(renewed, upgrade)).toMatchObject({ replaced: 'sub_1' });
});

test('Deve mandar cancelar uma assinatura anterior à que está valendo', () => {
  const live = { ...active, gatewaySubscriptionId: 'sub_2', gatewaySubscriptionStartedAt: FEB };
  expect(applySubscriptionEvent(live, event({ occurredAt: MAR }))).toEqual({
    kind: 'cancel_stray',
  });
});

test('Deve reativar uma assinatura cancelada com uma nova', () => {
  const next = stateAfter(canceled, event({ gatewaySubscriptionId: 'sub_2' }));
  expect(next).toMatchObject({ status: 'active', canceledAt: null });
});

test('Deve deixar em atraso quando o pagamento falha', () => {
  const failed = event({ type: 'payment_failed', currentPeriodEnd: null });
  expect(stateAfter(active, failed)).toEqual({ ...active, status: 'past_due', lastEventAt: FEB });
});

test('Deve usar o momento da falha quando não há fim de período', () => {
  const current = { ...active, currentPeriodEnd: null };
  const failed = event({ type: 'payment_failed', currentPeriodEnd: null });
  expect(stateAfter(current, failed).currentPeriodEnd).toEqual(FEB);
});

test('Deve cancelar a assinatura', () => {
  const next = stateAfter(active, event({ type: 'canceled' }));
  expect(next).toMatchObject({ status: 'canceled', canceledAt: FEB, currentPeriodEnd: FEB });
});

test('Deve manter o acesso quando o cancelamento é para o fim do período', () => {
  const next = stateAfter(active, event({ type: 'cancel_scheduled', currentPeriodEnd: null }));
  expect(next).toEqual({ ...active, canceledAt: FEB, lastEventAt: FEB });
});

test('Deve manter o acesso quando o cancelamento pedido pelo professor é confirmado', () => {
  const requested = { ...active, canceledAt: JAN };
  expect(applySubscriptionEvent(requested, event({ type: 'canceled' }))).toEqual({
    kind: 'ignore',
  });
});

test('Deve guardar o cancelamento que chega antes da ativação', () => {
  const next = stateAfter(null, event({ type: 'canceled' }));
  expect(next).toMatchObject({ status: 'canceled', canceledAt: FEB, lastEventAt: FEB });
  expect(applySubscriptionEvent(next, event({ occurredAt: JAN }))).toEqual({ kind: 'ignore' });
});

test('Deve guardar o cancelamento para o fim do período que chega primeiro', () => {
  const next = stateAfter(null, event({ type: 'cancel_scheduled' }));
  expect(next).toMatchObject({ status: 'active', canceledAt: FEB });
});

test.each([
  ['um evento atrasado', active, event({ occurredAt: new Date('2027-01-01T00:00:00Z') })],
  ['uma falha sem assinatura', null, event({ type: 'payment_failed' })],
  [
    'o cancelamento de outra assinatura',
    active,
    event({ type: 'canceled', gatewaySubscriptionId: 'sub_0' }),
  ],
  ['uma falha depois do cancelamento', canceled, event({ type: 'payment_failed' })],
])('Não deve aplicar %s', (_case, current, change) => {
  expect(applySubscriptionEvent(current, change)).toEqual({ kind: 'ignore' });
});

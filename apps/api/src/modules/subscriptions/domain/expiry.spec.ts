import { daysLeftInTrial, statusAfterExpiry } from './expiry';
import type { ExpiringAccess } from './expiry';

const AT = new Date('2027-02-10T12:00:00Z');
const RULES = { at: AT, graceDays: 7 };
const daysAgo = (days: number) => new Date(AT.getTime() - days * 24 * 60 * 60 * 1000);

function access(overrides: Partial<ExpiringAccess>): ExpiringAccess {
  return { status: 'trialing', trialEndsAt: daysAgo(1), subscription: null, ...overrides };
}

test.each([
  ['o teste vencido', access({}), 'past_due'],
  ['o teste vencido há mais que a carência', access({ trialEndsAt: daysAgo(8) }), 'canceled'],
  ['o teste em andamento', access({ trialEndsAt: daysAgo(-1) }), null],
  ['o teste que vence agora', access({ trialEndsAt: AT }), null],
  ['a carência em curso', access({ status: 'past_due', trialEndsAt: daysAgo(7) }), null],
  ['a carência esgotada', access({ status: 'past_due', trialEndsAt: daysAgo(8) }), 'canceled'],
  ['uma conta ativa', access({ status: 'active', trialEndsAt: daysAgo(30) }), null],
  ['uma conta cancelada', access({ status: 'canceled', trialEndsAt: daysAgo(30) }), null],
  [
    'quem tem uma assinatura ativa',
    access({ subscription: { status: 'active', currentPeriodEnd: null, canceledAt: null } }),
    null,
  ],
  [
    'a carência contada do fim do período pago',
    access({
      status: 'past_due',
      trialEndsAt: daysAgo(60),
      subscription: { status: 'past_due', currentPeriodEnd: daysAgo(3), canceledAt: null },
    }),
    null,
  ],
  [
    'a carência esgotada depois do período pago',
    access({
      status: 'past_due',
      trialEndsAt: daysAgo(60),
      subscription: { status: 'past_due', currentPeriodEnd: daysAgo(8), canceledAt: null },
    }),
    'canceled',
  ],
  [
    'a assinatura cancelada com o período ainda pago',
    access({
      status: 'active',
      subscription: { status: 'active', currentPeriodEnd: daysAgo(-3), canceledAt: daysAgo(1) },
    }),
    null,
  ],
  [
    'a assinatura cancelada com o período encerrado, sem carência',
    access({
      status: 'active',
      subscription: { status: 'active', currentPeriodEnd: daysAgo(1), canceledAt: daysAgo(10) },
    }),
    'canceled',
  ],
  [
    'a assinatura cancelada sem fim de período',
    access({
      status: 'active',
      subscription: { status: 'active', currentPeriodEnd: null, canceledAt: daysAgo(1) },
    }),
    'canceled',
  ],
])('Deve resolver %s', (_case, input, expected) => {
  expect(statusAfterExpiry(input, RULES)).toBe(expected);
});

test.each([
  ['trialing', daysAgo(-14), 14],
  ['trialing', daysAgo(-0.5), 1],
  ['trialing', daysAgo(1), 0],
  ['active', daysAgo(-5), 0],
] as const)('Deve contar os dias de teste de %s até %s: %s', (status, endsAt, days) => {
  expect(daysLeftInTrial(status, endsAt, AT)).toBe(days);
});

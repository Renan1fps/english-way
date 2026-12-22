import { entitlementsOf, fitsStudentLimit, hasFeature } from './entitlements';
import type { PlanHolder } from './entitlements';
import { findPlan, PLAN_FEATURES, PLANS } from './plans';

const active = (subscriptionPlan: PlanHolder['subscriptionPlan']): PlanHolder => ({
  subscriptionStatus: 'active',
  subscriptionPlan,
});

test('Deve ter os três planos com preços e limites', () => {
  expect(PLANS.map(({ id, priceCents, studentLimit }) => [id, priceCents, studentLimit])).toEqual([
    ['inicio', 2990, 5],
    ['profissional', 4990, 30],
    ['sem_limite', 8990, null],
  ]);
  expect(findPlan('mensal')).toBeUndefined();
});

test.each([
  ['em teste', { subscriptionStatus: 'trialing', subscriptionPlan: null }],
  ['em teste com plano', { subscriptionStatus: 'trialing', subscriptionPlan: 'inicio' }],
  ['em carência sem assinatura', { subscriptionStatus: 'past_due', subscriptionPlan: null }],
] as const)('Deve liberar tudo a quem está %s', (_case, holder) => {
  expect(entitlementsOf(holder)).toEqual({ studentLimit: null, features: PLAN_FEATURES });
});

test.each([
  ['inicio', 5, false],
  ['profissional', 30, true],
  ['sem_limite', null, true],
] as const)('Deve aplicar o plano %s', (plan, studentLimit, hasCharges) => {
  expect(entitlementsOf(active(plan)).studentLimit).toBe(studentLimit);
  PLAN_FEATURES.forEach((feature) => expect(hasFeature(active(plan), feature)).toBe(hasCharges));
});

test('Deve manter o plano de quem está com o pagamento em atraso', () => {
  const holder: PlanHolder = { subscriptionStatus: 'past_due', subscriptionPlan: 'inicio' };
  expect(entitlementsOf(holder)).toMatchObject({ studentLimit: 5 });
});

test('Não deve liberar nada à conta cancelada', () => {
  const holder: PlanHolder = { subscriptionStatus: 'canceled', subscriptionPlan: 'sem_limite' };
  expect(entitlementsOf(holder)).toEqual({ studentLimit: 0, features: [] });
});

test.each([
  ['inicio', 5, true],
  ['inicio', 6, false],
  ['profissional', 30, true],
  ['profissional', 31, false],
  ['sem_limite', 10_000, true],
] as const)('Deve dizer se %s comporta %i alunos', (plan, students, fits) => {
  expect(fitsStudentLimit(active(plan), students)).toBe(fits);
});

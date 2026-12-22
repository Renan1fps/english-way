import { decideAccess } from './access';

test.each([
  ['trialing', 'GET', 'allow'],
  ['trialing', 'POST', 'allow'],
  ['active', 'GET', 'allow'],
  ['active', 'DELETE', 'allow'],
  ['past_due', 'GET', 'warn'],
  ['past_due', 'PATCH', 'warn'],
  ['canceled', 'GET', 'allow'],
  ['canceled', 'HEAD', 'allow'],
  ['canceled', 'OPTIONS', 'allow'],
  ['canceled', 'POST', 'deny'],
  ['canceled', 'PUT', 'deny'],
  ['canceled', 'PATCH', 'deny'],
  ['canceled', 'DELETE', 'deny'],
] as const)('Deve decidir para %s em %s: %s', (status, method, decision) => {
  expect(decideAccess(status, method)).toBe(decision);
});

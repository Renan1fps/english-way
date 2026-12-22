import { billingStanding, isOpenCharge, transitionCharge } from './charge-status';

describe('transitionCharge', () => {
  test.each([
    ['pending', 'pay', 'paid'],
    ['pending', 'cancel', 'canceled'],
    ['pending', 'mark_overdue', 'overdue'],
    ['overdue', 'pay', 'paid'],
    ['overdue', 'cancel', 'canceled'],
  ] as const)('Deve levar %s com %s a %s', (status, event, next) => {
    expect(transitionCharge(status, event)).toEqual({ ok: true, status: next });
  });

  test.each([
    ['overdue', 'mark_overdue'],
    ['paid', 'pay'],
    ['paid', 'cancel'],
    ['paid', 'mark_overdue'],
    ['canceled', 'pay'],
    ['canceled', 'cancel'],
    ['canceled', 'mark_overdue'],
  ] as const)('Não deve aceitar %s com %s', (status, event) => {
    expect(transitionCharge(status, event)).toEqual({ ok: false, reason: status });
  });
});

describe('billingStanding', () => {
  test.each([
    [[], 'em_dia'],
    [['paid', 'canceled'], 'em_dia'],
    [['paid', 'pending'], 'pendente'],
    [['pending', 'overdue'], 'atrasado'],
  ] as const)('Deve classificar %j como %s', (statuses, standing) => {
    expect(billingStanding([...statuses])).toBe(standing);
  });
});

describe('isOpenCharge', () => {
  test.each([
    ['pending', true],
    ['overdue', true],
    ['paid', false],
    ['canceled', false],
  ] as const)('Deve responder que %s em aberto é %s', (status, open) => {
    expect(isOpenCharge(status)).toBe(open);
  });
});

import { computeBalance, expiredRemainders, nextExpiry, pickCreditToConsume } from './credits';
import type { CreditReason, LedgerEntry } from './credits';
import { packExpiresAt } from './dates';

const NOW = new Date('2027-02-01T12:00:00Z');
const LATER = new Date('2027-03-01T03:00:00Z');
const MUCH_LATER = new Date('2027-05-01T03:00:00Z');
const PAST = new Date('2027-01-01T03:00:00Z');

const purchase = (id: string, delta: number, expiresAt: Date | null): LedgerEntry => ({
  id,
  delta,
  reason: 'purchase',
  expiresAt,
  sourceEntryId: null,
});

const movement = (reason: CreditReason, sourceEntryId: string, delta: number): LedgerEntry => ({
  id: `${reason}-${sourceEntryId}-${delta}`,
  delta,
  reason,
  expiresAt: null,
  sourceEntryId,
});

describe('saldo de créditos', () => {
  test('Deve somar as compras e descontar o que foi consumido', () => {
    const entries = [
      purchase('a', 4, LATER),
      purchase('b', 2, null),
      movement('consumed', 'a', -1),
    ];
    expect(computeBalance(entries, NOW)).toBe(5);
  });

  test('Deve devolver o crédito estornado', () => {
    const entries = [
      purchase('a', 1, LATER),
      movement('consumed', 'a', -1),
      movement('refunded', 'a', 1),
    ];
    expect(computeBalance(entries, NOW)).toBe(1);
    expect(pickCreditToConsume(entries, NOW)).toBe('a');
  });

  test('Não deve contar o que sobrou de uma compra vencida', () => {
    const entries = [
      purchase('old', 4, PAST),
      movement('consumed', 'old', -1),
      purchase('new', 2, LATER),
    ];
    expect(computeBalance(entries, NOW)).toBe(2);
  });

  test('Deve valer até a meia-noite do professor e vencer exatamente nela', () => {
    const expiresAt = packExpiresAt({
      purchasedOn: '2027-01-02',
      expiryDays: 30,
      timezone: 'America/Sao_Paulo',
    });
    const entries = [purchase('a', 1, expiresAt)];
    expect(computeBalance(entries, new Date('2027-02-02T02:59:59.999Z'))).toBe(1);
    expect(computeBalance(entries, new Date('2027-02-02T03:00:00.000Z'))).toBe(0);
  });
});

describe('escolha do crédito a consumir', () => {
  test('Deve escolher o que vence primeiro e deixar os sem prazo por último', () => {
    const entries = [
      purchase('never', 1, null),
      purchase('later', 1, MUCH_LATER),
      purchase('soon', 1, LATER),
    ];
    expect(pickCreditToConsume(entries, NOW)).toBe('soon');
    expect(pickCreditToConsume([...entries, movement('consumed', 'soon', -1)], NOW)).toBe('later');
    expect(nextExpiry(entries, NOW)).toEqual(LATER);
  });

  test('Não deve escolher compra vencida ou esgotada', () => {
    const entries = [
      purchase('expired', 1, PAST),
      purchase('used', 1, null),
      movement('consumed', 'used', -1),
    ];
    expect(pickCreditToConsume(entries, NOW)).toBeNull();
    expect(nextExpiry(entries, NOW)).toBeNull();
  });
});

describe('sobras vencidas', () => {
  test('Deve apontar a sobra de cada compra vencida', () => {
    const entries = [
      purchase('a', 4, PAST),
      movement('consumed', 'a', -1),
      purchase('b', 2, LATER),
    ];
    expect(expiredRemainders(entries, NOW)).toEqual([
      { purchaseId: 'a', remaining: 3, expiresAt: PAST },
    ]);
  });

  test('Não deve dar baixa duas vezes, mesmo com estorno posterior', () => {
    const entries = [
      purchase('a', 2, PAST),
      movement('consumed', 'a', -1),
      movement('expired', 'a', -1),
      movement('refunded', 'a', 1),
    ];
    expect(expiredRemainders(entries, NOW)).toEqual([]);
    expect(computeBalance(entries, NOW)).toBe(0);
  });
});

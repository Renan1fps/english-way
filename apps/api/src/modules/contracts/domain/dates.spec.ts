import { localDateOf, packExpiresAt, periodsIntersect } from './dates';

const SAO_PAULO = 'America/Sao_Paulo';

describe('periodsIntersect', () => {
  test.each([
    ['que compartilham o último dia', '2027-01-01', '2027-03-31', '2027-03-31', null],
    ['ambos sem término', '2027-01-01', null, '2030-01-01', null],
  ])('Deve cruzar períodos %s', (_case, from, until, otherFrom, otherUntil) => {
    const a = { from, until };
    const b = { from: otherFrom, until: otherUntil };
    expect(periodsIntersect(a, b)).toBe(true);
    expect(periodsIntersect(b, a)).toBe(true);
  });

  test('Não deve cruzar períodos consecutivos', () => {
    const first = { from: '2027-01-01', until: '2027-03-31' };
    const second = { from: '2027-04-01', until: null };
    expect(periodsIntersect(first, second)).toBe(false);
    expect(periodsIntersect(second, first)).toBe(false);
  });
});

describe('datas no fuso do professor', () => {
  test('Deve usar o dia local, não o dia em UTC', () => {
    expect(localDateOf(new Date('2027-01-16T02:59:59Z'), SAO_PAULO)).toBe('2027-01-15');
  });

  test('Deve expirar o pacote à meia-noite do professor após o último dia', () => {
    const expiresAt = packExpiresAt({
      purchasedOn: '2027-01-15',
      expiryDays: 90,
      timezone: SAO_PAULO,
    });
    expect(expiresAt?.toISOString()).toBe('2027-04-16T03:00:00.000Z');
  });

  test('Não deve expirar quando a política não define prazo', () => {
    const input = { purchasedOn: '2027-01-15', expiryDays: null, timezone: SAO_PAULO };
    expect(packExpiresAt(input)).toBeNull();
  });

  test('Não deve aceitar fuso ou data inválidos', () => {
    const invalid = { purchasedOn: '2027-02-30', expiryDays: 1, timezone: SAO_PAULO };
    expect(() => packExpiresAt(invalid)).toThrow(RangeError);
    expect(() => localDateOf(new Date(), 'Marte/Base')).toThrow(RangeError);
  });
});

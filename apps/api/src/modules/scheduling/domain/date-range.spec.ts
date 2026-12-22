import { countDays, instantsOf, localDateIn } from './date-range';

const ZONE = 'America/Sao_Paulo';

describe('instantsOf', () => {
  test('Deve ir da primeira meia-noite até a meia-noite depois do último dia', () => {
    expect(instantsOf({ from: '2027-01-15', until: '2027-01-16' }, ZONE)).toEqual({
      startsAt: new Date('2027-01-15T03:00:00Z'),
      endsAt: new Date('2027-01-17T03:00:00Z'),
    });
  });
});

describe('countDays', () => {
  test.each([
    ['2027-01-15', '2027-01-15', 1],
    ['2027-01-01', '2027-03-03', 62],
    ['2027-01-15', '2027-01-14', 0],
  ])('Deve contar de %s a %s', (from, until, days) => {
    expect(countDays({ from, until })).toBe(days);
  });
});

describe('localDateIn', () => {
  test('Deve usar a data do fuso', () => {
    expect(localDateIn(new Date('2027-01-16T02:00:00Z'), ZONE)).toBe('2027-01-15');
  });
});

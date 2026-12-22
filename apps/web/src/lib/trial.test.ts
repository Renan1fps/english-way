import { describe, expect, test } from 'vitest';
import { trialDaysLeft } from './trial';

const NOW = new Date('2027-01-10T12:00:00Z');

describe('Dias de teste', () => {
  test.each([
    ['2027-01-15T12:00:00Z', 5],
    ['2027-01-10T13:00:00Z', 1],
    ['2027-01-10T12:00:00Z', 0],
    ['2027-01-01T12:00:00Z', 0],
  ])('Deve contar o teste que termina em %s', (endsAt, days) => {
    expect(trialDaysLeft(endsAt, NOW)).toBe(days);
  });
});

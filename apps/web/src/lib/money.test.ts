import { expect, test } from 'vitest';
import { parseBRL } from './money';

test.each([
  ['250', 25000],
  ['1.250,00', 125000],
  ['R$ 1.250,5', 125050],
  ['0,99', 99],
  ['1250', 125000],
])('Deve ler %s como %i centavos', (text, cents) => {
  expect(parseBRL(text)).toBe(cents);
});

test.each(['', 'abc', '12.50', '1,234', '-5'])('Não deve ler %s como valor', (text) => {
  expect(parseBRL(text)).toBeNull();
});

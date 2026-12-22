import { describe, expect, test } from 'vitest';
import {
  addDays,
  dayKey,
  formatBRL,
  formatDate,
  formatDateTime,
  formatMonth,
  formatTime,
} from './format';

const NBSP = '\u00a0';

describe('formatBRL', () => {
  test.each([
    [0, '0,00'],
    [5, '0,05'],
    [32000, '320,00'],
    [125000, '1.250,00'],
  ])('Deve formatar %i centavos como R$ %s', (cents, amount) => {
    expect(formatBRL(cents)).toBe(`R$${NBSP}${amount}`);
  });

  test('Deve manter o sinal de um valor negativo', () => {
    expect(formatBRL(-1050)).toBe(`-R$${NBSP}10,50`);
  });
});

describe('formatDate', () => {
  test.each([
    ['America/Sao_Paulo', '20/12/2026'],
    ['Europe/Lisbon', '21/12/2026'],
  ])('Deve mostrar o dia do instante no fuso %s', (timeZone, expected) => {
    expect(formatDate('2026-12-21T01:00:00Z', timeZone)).toBe(expected);
  });

  test.each(['America/Sao_Paulo', 'Pacific/Auckland'])(
    'Não deve mudar o dia de uma data de calendário no fuso %s',
    (timeZone) => {
      expect(formatDate('2026-12-21', timeZone)).toBe('21/12/2026');
    },
  );
});

describe('formatDateTime', () => {
  test.each([
    ['America/Sao_Paulo', /^21\/12\/2026,? 14:00$/],
    ['America/Manaus', /^21\/12\/2026,? 13:00$/],
  ])('Deve mostrar data e hora no fuso %s', (timeZone, expected) => {
    expect(formatDateTime('2026-12-21T17:00:00Z', timeZone)).toMatch(expected);
  });
});

test('Deve contar o dia no fuso informado, e não em UTC', () => {
  expect(dayKey('2027-01-15T01:00:00Z', 'America/Sao_Paulo')).toBe('2027-01-14');
  expect(formatTime('2027-01-15T01:00:00Z', 'America/Sao_Paulo')).toBe('22:00');
  expect(addDays('2027-01-25', 13)).toBe('2027-02-07');
  expect(formatMonth('2027-01')).toBe('janeiro de 2027');
});

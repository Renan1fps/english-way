import { describe, expect, test } from 'vitest';
import {
  dayOf,
  endOfDay,
  isDay,
  periodLabel,
  timeOf,
  toInstant,
  weekDays,
  weekStart,
} from './time';

const ZONE = 'America/Sao_Paulo';

describe('Datas no fuso do professor', () => {
  test('Deve ler e escrever os horários no fuso, não no do navegador', () => {
    expect(toInstant('2027-01-13', '22:30', ZONE)).toBe('2027-01-14T01:30:00.000Z');
    expect(dayOf('2027-01-14T01:30:00Z', ZONE)).toBe('2027-01-13');
    expect(timeOf('2027-01-14T01:30:00Z', ZONE)).toBe('22:30');
    expect(endOfDay('2027-01-13', ZONE)).toBe('2027-01-14T02:59:00.000Z');
  });

  test.each(['2027-01-11', '2027-01-13', '2027-01-17'])(
    'Deve começar a semana de %s na segunda-feira',
    (day) => {
      expect(weekStart(day)).toBe('2027-01-11');
      expect(weekDays(weekStart(day))).toHaveLength(7);
    },
  );

  test.each(['', 'amanhã', '2027-02-30', undefined])('Não deve aceitar %s como dia', (value) => {
    expect(isDay(value)).toBe(false);
  });
});

test.each([
  ['2027-01-11', '2027-01-17', '11 a 17 de jan.'],
  ['2026-12-28', '2027-01-03', '28 de dez. a 3 de jan.'],
])('Deve resumir o período de %s a %s', (from, to, label) => {
  expect(periodLabel(from, to)).toBe(label);
});

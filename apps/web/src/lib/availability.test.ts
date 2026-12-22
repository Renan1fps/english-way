import { describe, expect, test } from 'vitest';
import { dayProblem, toDrafts, toWindows, type WindowDraft } from './availability';

const window = (startTime: string, endTime: string): WindowDraft => ({
  ...{ key: `${startTime}-${endTime}`, weekday: 1 },
  ...{ startTime, endTime },
});

describe('Disponibilidade', () => {
  test('Deve tratar 00:00 no fim como meia-noite, ida e volta', () => {
    const saved = [{ weekday: 1, startTime: '20:00', endTime: '24:00' }] as never;

    const drafts = toDrafts(saved);

    expect(drafts[0]!.endTime).toBe('00:00');
    expect(toWindows(drafts)).toEqual(saved);
  });

  test.each([
    ['vazio', []],
    ['em sequência', [window('08:00', '12:00'), window('12:00', '00:00')]],
  ])('Deve aceitar um dia %s', (_case, windows) => {
    expect(dayProblem(windows)).toBeNull();
  });

  test.each([
    ['sem fim', [window('08:00', '')], 'Preencha o início e o fim.'],
    ['invertido', [window('12:00', '08:00')], 'O fim precisa ser depois do início.'],
    [
      'sobreposto',
      [window('11:00', '13:00'), window('08:00', '12:00')],
      'Há horários que se sobrepõem.',
    ],
  ])('Não deve aceitar um horário %s', (_case, windows, message) => {
    expect(dayProblem(windows)).toBe(message);
  });
});

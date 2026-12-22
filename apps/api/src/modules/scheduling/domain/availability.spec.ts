import { findWindowProblems, mergeAdjacentWindows } from './availability';
import type { AvailabilityWindow, Weekday } from './recurrence';

const window = (startTime: string, endTime: string, weekday: Weekday = 1): AvailabilityWindow => ({
  weekday,
  startTime,
  endTime,
});

describe('findWindowProblems', () => {
  test('Deve aceitar janelas que se tocam ou são de dias diferentes', () => {
    const windows = [
      window('08:00', '10:00'),
      window('10:00', '24:00'),
      window('09:00', '11:00', 2),
    ];
    expect(findWindowProblems(windows)).toEqual([]);
  });

  test.each([
    ['vazia', [window('10:00', '10:00')], { index: 0, code: 'EMPTY_WINDOW' }],
    ['invertida', [window('10:00', '09:00')], { index: 0, code: 'EMPTY_WINDOW' }],
    [
      'sobreposta',
      [window('08:00', '10:00'), window('09:59', '11:00')],
      { index: 1, code: 'WINDOWS_OVERLAP' },
    ],
    [
      'contida em outra',
      [window('08:00', '12:00'), window('09:00', '10:00')],
      { index: 1, code: 'WINDOWS_OVERLAP' },
    ],
  ])('Não deve aceitar uma janela %s', (_case, windows, problem) => {
    expect(findWindowProblems(windows)).toEqual([problem]);
  });
});

describe('mergeAdjacentWindows', () => {
  test('Deve juntar as janelas encostadas de um mesmo dia, em ordem', () => {
    const windows = [
      window('12:00', '14:00'),
      window('08:00', '09:00', 2),
      window('10:00', '12:00'),
      window('15:00', '16:00'),
    ];
    expect(mergeAdjacentWindows(windows)).toEqual([
      window('10:00', '14:00'),
      window('15:00', '16:00'),
      window('08:00', '09:00', 2),
    ]);
  });

  test('Deve manter o fim mais tardio quando uma janela contém a outra', () => {
    const windows = [window('08:00', '12:00'), window('09:00', '10:00')];
    expect(mergeAdjacentWindows(windows)).toEqual([window('08:00', '12:00')]);
  });
});

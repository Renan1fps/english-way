import { slotsOverlap, validateSlots } from './slots';
import type { WeeklySlot } from './slots';

const slot = (weekday: number, start: string, durationMin = 60) =>
  ({ weekday, start, durationMin }) as WeeklySlot;

describe('slotsOverlap', () => {
  test.each([
    ['mesmo horário', slot(1, '10:00'), slot(1, '10:00')],
    ['sobreposição parcial', slot(1, '10:00'), slot(1, '10:59')],
    ['um dentro do outro', slot(1, '09:00', 180), slot(1, '10:00', 30)],
    ['passando da meia-noite', slot(1, '23:30'), slot(2, '00:00')],
    ['de domingo para segunda', slot(7, '23:30'), slot(1, '00:00')],
  ])('Deve detectar %s, em qualquer ordem', (_case, a, b) => {
    expect(slotsOverlap(a, b)).toBe(true);
    expect(slotsOverlap(b, a)).toBe(true);
  });

  test.each([
    ['horários que apenas se encostam', slot(1, '10:00'), slot(1, '11:00')],
    ['dias diferentes', slot(1, '10:00'), slot(2, '10:00')],
    ['fim de domingo encostando em segunda', slot(7, '23:00'), slot(1, '00:00')],
  ])('Não deve acusar %s', (_case, a, b) => {
    expect(slotsOverlap(a, b)).toBe(false);
    expect(slotsOverlap(b, a)).toBe(false);
  });
});

describe('validateSlots', () => {
  test('Deve aceitar horários que não se sobrepõem', () => {
    expect(validateSlots([slot(1, '10:00'), slot(1, '11:00'), slot(3, '10:00')])).toEqual({
      ok: true,
    });
  });

  test.each([
    ['dia zero', slot(0, '10:00')],
    ['dia oito', slot(8, '10:00')],
    ['dia fracionado', slot(1.5, '10:00')],
    ['hora inexistente', slot(1, '24:00')],
    ['hora sem zero à esquerda', slot(1, '9:00')],
    ['duração zero', slot(1, '10:00', 0)],
    ['duração fracionada', slot(1, '10:00', 30.5)],
    ['duração maior que um dia', slot(1, '10:00', 1441)],
  ])('Não deve aceitar %s', (_case, invalid) => {
    expect(validateSlots([slot(2, '10:00'), invalid])).toEqual({
      ok: false,
      code: 'INVALID_SLOT',
      index: 1,
    });
  });

  test('Não deve aceitar horários sobrepostos entre si', () => {
    expect(validateSlots([slot(1, '10:00'), slot(1, '10:30')])).toEqual({
      ok: false,
      code: 'SLOTS_OVERLAP',
      index: 1,
    });
  });
});

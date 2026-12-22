import { attendanceRate, inAttendanceWindow } from './attendance';
import type { AttendedLesson } from './attendance';

const lesson = (status: string, overrides: Partial<AttendedLesson> = {}): AttendedLesson => ({
  startsAt: new Date('2027-01-10T13:00:00Z'),
  status,
  canceledBy: null,
  countsAsGiven: false,
  ...overrides,
});

const completed = lesson('completed', { countsAsGiven: true });

describe('attendanceRate', () => {
  test.each([
    ['uma falta', lesson('no_show', { countsAsGiven: true }), 0.5],
    [
      'um cancelamento tardio do aluno que conta',
      lesson('canceled', { canceledBy: 'student', countsAsGiven: true }),
      0.5,
    ],
    ['um cancelamento no prazo', lesson('canceled', { canceledBy: 'student' }), 1],
    [
      'um cancelamento do professor',
      lesson('canceled', { canceledBy: 'teacher', countsAsGiven: true }),
      1,
    ],
    ['uma aula ainda agendada', lesson('scheduled'), 1],
  ])('Deve calcular a presença com %s', (_case, other, rate) => {
    expect(attendanceRate([completed, other])).toBe(rate);
  });

  test.each([[[]], [[lesson('scheduled'), lesson('canceled', { canceledBy: 'teacher' })]]])(
    'Não deve calcular uma taxa quando nada conta',
    (lessons) => {
      expect(attendanceRate(lessons)).toBeNull();
    },
  );
});

describe('inAttendanceWindow', () => {
  const now = new Date('2027-04-10T12:00:00Z');
  const at = (startsAt: string) => ({ startsAt: new Date(startsAt) });

  test('Deve manter só as aulas dos últimos 90 dias até agora', () => {
    const edge = at('2027-01-10T12:00:00Z');
    const current = at('2027-04-10T12:00:00Z');
    const lessons = [at('2027-01-10T11:59:59Z'), edge, current, at('2027-04-10T12:00:01Z')];
    expect(inAttendanceWindow(lessons, now)).toEqual([edge, current]);
  });
});

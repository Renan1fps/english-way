import { isLoggable } from './loggable';

const NOW = new Date('2027-01-15T12:00:00Z');
const at = (status: string, startsAt: string) => ({ status, startsAt: new Date(startsAt) });

describe('isLoggable', () => {
  test.each([
    ['uma aula agendada que já passou', at('scheduled', '2027-01-14T12:00:00Z')],
    ['uma aula que começa em 2 horas', at('scheduled', '2027-01-15T14:00:00Z')],
    ['uma aula concluída', at('completed', '2027-01-20T12:00:00Z')],
    ['uma falta', at('no_show', '2027-01-14T12:00:00Z')],
  ])('Deve aceitar %s', (_case, lesson) => {
    expect(isLoggable(lesson, NOW)).toBe(true);
  });

  test.each([
    ['uma aula a mais de 2 horas', at('scheduled', '2027-01-15T14:00:01Z')],
    ['uma aula cancelada', at('canceled', '2027-01-14T12:00:00Z')],
  ])('Não deve aceitar %s', (_case, lesson) => {
    expect(isLoggable(lesson, NOW)).toBe(false);
  });
});

import { cancellationMessage } from './cancellation-message';
import type { CancellationFacts } from './cancellation-message';
import type { LessonCanceler } from './lesson';

const UNTIL = new Date('2027-02-16T01:00:00Z'); // February 15th in São Paulo

const NOTHING: CancellationFacts = {
  kind: 'on_time',
  countsAsGiven: false,
  makeupGranted: false,
  makeupReturned: false,
  makeupExpiresAt: null,
  canceledMakeup: false,
};

describe('cancellationMessage', () => {
  test.each<[string, Partial<CancellationFacts>, LessonCanceler, string]>([
    [
      'a reposição ganha pelo aluno',
      { makeupGranted: true, makeupExpiresAt: UNTIL },
      'student',
      'Cancelamento dentro do prazo: você ganhou 1 reposição válida até 15/02.',
    ],
    [
      'a reposição dada pelo cancelamento do professor',
      { makeupGranted: true, makeupExpiresAt: UNTIL },
      'teacher',
      'Aula cancelada: o aluno ganhou 1 reposição válida até 15/02.',
    ],
    [
      'o limite do mês',
      {},
      'student',
      'Cancelamento dentro do prazo: o limite de reposições deste mês já foi atingido.',
    ],
    [
      'a reposição devolvida',
      { makeupReturned: true, makeupExpiresAt: UNTIL, canceledMakeup: true },
      'student',
      'Cancelamento dentro do prazo: sua reposição foi devolvida e vale até 15/02.',
    ],
    [
      'a reposição já vencida',
      { canceledMakeup: true },
      'student',
      'Cancelamento dentro do prazo: a reposição usada nesta aula já venceu.',
    ],
    [
      'o cancelamento tardio que conta como aula dada',
      { kind: 'late', countsAsGiven: true },
      'student',
      'Cancelamento fora do prazo: a aula conta como dada.',
    ],
    [
      'o cancelamento tardio que não conta como aula dada',
      { kind: 'late' },
      'student',
      'Cancelamento fora do prazo: a aula não conta como dada, mas não gera reposição.',
    ],
  ])('Deve explicar %s', (_, facts, canceledBy, expected) => {
    const timezone = 'America/Sao_Paulo';

    const message = cancellationMessage({ ...NOTHING, ...facts, canceledBy, timezone });

    expect(message).toBe(expected);
  });
});

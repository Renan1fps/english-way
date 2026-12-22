import { DateTime } from 'luxon';
import type { LessonCanceler } from './lesson';

export type CancellationFacts = {
  kind: 'on_time' | 'late';
  countsAsGiven: boolean;
  makeupGranted: boolean;
  /** The canceled lesson was a make-up, and the student's credit is open again. */
  makeupReturned: boolean;
  /** Until when the granted or returned make-up is valid. */
  makeupExpiresAt: Date | null;
  canceledMakeup: boolean;
};

type MessageInput = CancellationFacts & { canceledBy: LessonCanceler; timezone: string };

/** What the person who canceled reads, in Portuguese. */
export function cancellationMessage(input: MessageInput): string {
  if (input.kind === 'late') {
    return input.countsAsGiven
      ? 'Cancelamento fora do prazo: a aula conta como dada.'
      : 'Cancelamento fora do prazo: a aula não conta como dada, mas não gera reposição.';
  }
  const prefix = input.canceledBy === 'teacher' ? 'Aula cancelada' : 'Cancelamento dentro do prazo';
  return `${prefix}: ${onTimeEffect(input)}.`;
}

function onTimeEffect(input: MessageInput): string {
  const until = input.makeupExpiresAt
    ? DateTime.fromJSDate(input.makeupExpiresAt, { zone: input.timezone }).toFormat('dd/MM')
    : '';
  if (input.makeupReturned) return `sua reposição foi devolvida e vale até ${until}`;
  if (input.makeupGranted) {
    const who = input.canceledBy === 'teacher' ? 'o aluno' : 'você';
    return `${who} ganhou 1 reposição válida até ${until}`;
  }
  return input.canceledMakeup
    ? 'a reposição usada nesta aula já venceu'
    : 'o limite de reposições deste mês já foi atingido';
}

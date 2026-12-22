import { normalizePhone } from '../../../common/phone';
import { formatBrl, formatDate, formatMoment } from './formatting';

export const SHARED_VOCABULARY_LIMIT = 5;

const NON_DIGITS = /\D/g;

export type Share = { text: string; whatsappUrl: string };

/** Who receives the message, and the page of the student area it points to. */
type Addressee = {
  studentName: string;
  link: string;
  /** The student has no account yet, so the link alone does not get them in. */
  needsInvite?: boolean;
};

const ASK_FOR_INVITE = 'Ainda sem acesso? Me peça o link de convite.';

type Moment = { startsAt: Date; timezone: string };

/**
 * Only what the student may see: the caller passes the shared view of a log, and nothing here
 * reads any other field.
 */
export type LessonSummaryInput = Addressee &
  Moment & {
    log: {
      topic: string | null;
      homework: string | null;
      items: { kind: string; content: string }[];
    };
  };

export type ChargeInput = Addressee & {
  description: string;
  amountCents: number;
  dueOn: string;
};

export type LessonInput = Addressee & Moment;

/** Without a usable phone, WhatsApp asks the teacher who to send it to. */
export function toShare(text: string, phone: string | null): Share {
  const digits = (phone && normalizePhone(phone))?.replace(NON_DIGITS, '') ?? '';
  return { text, whatsappUrl: `https://wa.me/${digits}?text=${encodeURIComponent(text)}` };
}

export function inviteText({ studentName, link }: Addressee): string {
  return `Olá ${studentName}! Criei seu acesso à minha área de alunos no TeacherHub: ${link}`;
}

function areaLines(label: string, { link, needsInvite }: Addressee): string[] {
  const line = `${label}: ${link}`;
  return needsInvite ? [line, ASK_FOR_INVITE] : [line];
}

export function lessonSummaryText(input: LessonSummaryInput): string {
  const { studentName, startsAt, timezone, log } = input;
  const words = log.items
    .filter((item) => item.kind === 'vocabulary')
    .slice(0, SHARED_VOCABULARY_LIMIT)
    .map((item) => item.content);
  return [
    `Olá ${studentName}! Resumo da aula de ${formatMoment(startsAt, timezone)}:`,
    log.topic && `Tema: ${log.topic}`,
    log.homework && `Tarefa: ${log.homework}`,
    words.length > 0 && `Vocabulário: ${words.join(', ')}`,
    ...areaLines('Veja na sua área', input),
  ]
    .filter(Boolean)
    .join('\n');
}

export function chargeText(input: ChargeInput): string {
  const { studentName, description, amountCents, dueOn } = input;
  return [
    `Olá ${studentName}! Segue a cobrança:`,
    `${description}: ${formatBrl(amountCents)}, vencimento em ${formatDate(dueOn)}.`,
    ...areaLines('Veja os detalhes na sua área', input),
  ].join('\n');
}

export function lessonReminderText(input: LessonInput): string {
  const { studentName, startsAt, timezone } = input;
  return [
    `Olá ${studentName}! Lembrete: nossa aula é ${formatMoment(startsAt, timezone)}.`,
    ...areaLines('Veja na sua área', input),
  ].join('\n');
}

export function makeupText(input: LessonInput): string {
  const { studentName, startsAt, timezone } = input;
  return [
    `Olá ${studentName}! Sua reposição está confirmada para ${formatMoment(startsAt, timezone)}.`,
    ...areaLines('Veja na sua área', input),
  ].join('\n');
}

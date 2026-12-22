import type { Mail, MailTemplate, MailTemplates } from '../mailer';

export type RenderedMail = { subject: string; html: string; text: string };

type Content = { subject: string; lines: string[]; action: string };

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

type ChargeData = MailTemplates['charge-created'];

function chargeLines(data: ChargeData, opening: string): string[] {
  const { name, teacherName, description, amount, dueOn, needsInvite } = data;
  const lines = [`Olá ${name}!`, opening, `${description}: ${amount}, vencimento em ${dueOn}.`];
  const invite = `Para entrar na sua área de alunos, peça o link de convite a ${teacherName}.`;
  return needsInvite ? [...lines, invite] : lines;
}

const CONTENT: { [T in MailTemplate]: (data: MailTemplates[T]) => Content } = {
  'email-verify': ({ name }) => ({
    subject: 'Confirme seu email no TeacherHub',
    lines: [`Olá ${name}!`, 'Confirme seu email para concluir seu cadastro.'],
    action: 'Confirmar email',
  }),
  'password-reset': ({ name }) => ({
    subject: 'Redefina sua senha do TeacherHub',
    lines: [
      `Olá ${name}!`,
      'Recebemos um pedido para redefinir sua senha. O link vale por 1 hora.',
      'Se não foi você, ignore este email.',
    ],
    action: 'Redefinir senha',
  }),
  invite: ({ name, teacherName }) => ({
    subject: `${teacherName} convidou você para o TeacherHub`,
    lines: [`Olá ${name}!`, `${teacherName} criou seu acesso à área de alunos no TeacherHub.`],
    action: 'Criar meu acesso',
  }),
  'lesson-reminder': ({ name, teacherName, startsAt }) => ({
    subject: `Lembrete: sua aula é ${startsAt}`,
    lines: [`Olá ${name}!`, `Sua aula com ${teacherName} é ${startsAt}.`],
    action: 'Ver minhas aulas',
  }),
  'charge-created': (data) => ({
    subject: `Nova cobrança de ${data.teacherName}`,
    lines: chargeLines(data, `${data.teacherName} registrou uma nova cobrança.`),
    action: 'Ver pagamentos',
  }),
  'charge-reminder': (data) => ({
    subject: `Sua cobrança vence em ${data.dueOn}`,
    lines: chargeLines(data, `Lembrete da sua cobrança com ${data.teacherName}.`),
    action: 'Ver pagamentos',
  }),
  'charge-overdue': (data) => ({
    subject: `Cobrança em atraso com ${data.teacherName}`,
    lines: [
      ...chargeLines(data, `Há uma cobrança em atraso com ${data.teacherName}.`),
      'Se você já pagou, desconsidere este aviso.',
    ],
    action: 'Ver pagamentos',
  }),
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]!);
}

function toHtml({ subject, lines, action }: Content, link: string): string {
  const paragraphs = lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  const anchor = `<p><a href="${escapeHtml(link)}">${escapeHtml(action)}</a></p>`;
  const head = `<head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>`;
  return `<!doctype html><html lang="pt-BR">${head}<body>${paragraphs}${anchor}</body></html>`;
}

export function renderMail({ template, data }: Mail): RenderedMail {
  // `Mail` ties each template to its data, which TypeScript cannot follow through the lookup.
  const content = (CONTENT[template] as (values: Mail['data']) => Content)(data);
  const text = [...content.lines, `${content.action}: ${data.link}`].join('\n\n');
  return { subject: content.subject, html: toHtml(content, data.link), text };
}

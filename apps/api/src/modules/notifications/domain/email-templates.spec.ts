import type { Mail } from '../mailer';
import { renderMail } from './email-templates';

const account = { name: 'Ana', link: 'https://app.test/x?token=abc&y=1' };
const charge = {
  ...account,
  teacherName: 'Marina',
  description: 'Mensalidade',
  amount: 'R$ 400,00',
  dueOn: '20/01/2027',
};

const MAILS: Mail[] = [
  { to: 'ana@example.com', template: 'email-verify', data: account },
  { to: 'ana@example.com', template: 'password-reset', data: account },
  { to: 'ana@example.com', template: 'invite', data: { ...account, teacherName: 'Marina' } },
  {
    to: 'ana@example.com',
    template: 'lesson-reminder',
    data: { ...account, teacherName: 'Marina', startsAt: 'segunda-feira, 18/01 às 10:00' },
  },
  { to: 'ana@example.com', template: 'charge-created', data: charge },
  { to: 'ana@example.com', template: 'charge-reminder', data: charge },
  { to: 'ana@example.com', template: 'charge-overdue', data: charge },
];

test.each(MAILS.map((mail) => [mail.template, mail] as const))(
  'Deve montar o email %s em português, com o link',
  (_template, mail) => {
    expect(renderMail(mail)).toMatchSnapshot();
  },
);

test('Deve pedir o convite no email de cobrança a quem não tem conta', () => {
  const data = { ...charge, needsInvite: true };
  const { text } = renderMail({ to: 'ana@example.com', template: 'charge-created', data });
  expect(text).toContain('peça o link de convite a Marina.');
});

test('Não deve deixar um nome virar marcação no HTML', () => {
  const data = { name: '<a href="x">Ana</a>', link: account.link };
  const { html } = renderMail({ to: 'ana@example.com', template: 'email-verify', data });
  expect(html).not.toContain('<a href="x">');
  expect(html).toContain('&lt;a href=&quot;x&quot;&gt;Ana&lt;/a&gt;');
});

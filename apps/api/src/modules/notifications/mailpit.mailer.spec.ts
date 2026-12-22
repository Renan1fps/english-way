import { createMailer } from './create-mailer';
import type { Mail } from './mailer';
import { MailpitMailer } from './mailpit.mailer';

const mail: Mail = {
  to: 'ana@example.com',
  template: 'email-verify',
  data: { name: 'Ana', link: 'http://localhost:3001/verificar-email?token=abc' },
};

test('Deve entregar o email na API do Mailpit', async () => {
  const send = jest.fn().mockResolvedValue({ ok: true });
  await new MailpitMailer({ url: 'http://mailpit:8025', send }).send(mail);
  const [url, request] = send.mock.calls[0];
  expect(url.toString()).toBe('http://mailpit:8025/api/v1/send');
  expect(JSON.parse(request.body)).toMatchObject({ To: [{ Email: 'ana@example.com' }] });
  expect(request.body).toContain('token=abc');
});

test('Deve falhar quando o Mailpit recusa', async () => {
  const send = jest.fn().mockResolvedValue({ ok: false, status: 500 });
  const mailer = new MailpitMailer({ url: 'http://mailpit:8025', send });
  await expect(mailer.send(mail)).rejects.toThrow('500');
});

test('Não deve iniciar o driver mailpit em produção', () => {
  const config = {
    mailDriver: 'mailpit' as const,
    isDevelopment: false,
    isProduction: true,
    mailpitUrl: 'http://mailpit:8025',
    resend: null,
  };
  expect(() => createMailer(config)).toThrow('not for production');
});

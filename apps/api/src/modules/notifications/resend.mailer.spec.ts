import { createMailer } from './create-mailer';
import type { Mail } from './mailer';
import { ResendMailer } from './resend.mailer';

const LOCAL = { isProduction: false, mailpitUrl: 'http://localhost:8025' };

const mail: Mail = {
  to: 'ana@example.com',
  template: 'email-verify',
  data: { name: 'Ana', link: 'https://app.test/x?token=secret-token' },
};

function mailerAnswering(answer: unknown) {
  const send = jest.fn().mockResolvedValue(answer);
  const client = { emails: { send } } as unknown as ConstructorParameters<
    typeof ResendMailer
  >[0]['client'];
  return { send, mailer: new ResendMailer({ client, from: 'TeacherHub <no-reply@app.test>' }) };
}

test('Deve enviar o email montado, com a chave de idempotência', async () => {
  const { send, mailer } = mailerAnswering({ data: { id: '1' }, error: null });
  await mailer.send(mail, { idempotencyKey: 'email-verify:1' });
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      from: 'TeacherHub <no-reply@app.test>',
      to: 'ana@example.com',
      subject: 'Confirme seu email no TeacherHub',
      html: expect.stringContaining('secret-token'),
      text: expect.stringContaining('secret-token'),
    }),
    { idempotencyKey: 'email-verify:1' },
  );
});

test('Não deve tratar como enviado o que o Resend recusou, nem expor o link no erro', async () => {
  const error = { name: 'rate_limit_exceeded', message: 'Slow down' };
  const { mailer } = mailerAnswering({ data: null, error });
  await expect(mailer.send(mail)).rejects.toThrow(
    /^Resend refused the email: rate_limit_exceeded: Slow down$/,
  );
});

test('Deve usar o Resend quando a chave e o remetente existem', () => {
  const resend = { apiKey: 're_test', from: 'no-reply@app.test' };
  const mailer = createMailer({ mailDriver: 'resend', isDevelopment: false, resend, ...LOCAL });
  expect(mailer).toBeInstanceOf(ResendMailer);
});

import { Logger } from '@nestjs/common';
import { ConsoleMailer } from './console.mailer';
import { createMailer } from './create-mailer';
import { InMemoryMailer } from './in-memory.mailer';
import type { Mail } from './mailer';

const mail: Mail = {
  to: 'ana@example.com',
  template: 'email-verify',
  data: { name: 'Ana', link: 'http://localhost:3001/verificar-email?token=secret-token' },
};

let log: jest.SpyInstance;

beforeEach(() => {
  log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
});

afterEach(() => {
  log.mockRestore();
});

test('Deve registrar o link do email em desenvolvimento', async () => {
  await createMailer({ mailDriver: 'console', isDevelopment: true, resend: null }).send(mail);
  expect(JSON.stringify(log.mock.calls)).toContain('secret-token');
});

test('Não deve registrar o link nem os dados do email fora do desenvolvimento', async () => {
  await createMailer({ mailDriver: 'console', isDevelopment: false, resend: null }).send(mail);
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(log.mock.calls)).not.toContain('secret-token');
});

test('Deve guardar os emails enviados em memória', async () => {
  const mailer = createMailer({ mailDriver: 'memory', isDevelopment: false, resend: null });
  await mailer.send(mail);
  expect(mailer).toBeInstanceOf(InMemoryMailer);
  expect((mailer as InMemoryMailer).sent).toEqual([mail]);
});

test('Deve usar o mailer de console por padrão de desenvolvimento', () => {
  expect(createMailer({ mailDriver: 'console', isDevelopment: true, resend: null })).toBeInstanceOf(
    ConsoleMailer,
  );
});

test('Não deve iniciar o driver resend sem a chave e o remetente', () => {
  expect(() => createMailer({ mailDriver: 'resend', isDevelopment: false, resend: null })).toThrow(
    'RESEND_API_KEY',
  );
});

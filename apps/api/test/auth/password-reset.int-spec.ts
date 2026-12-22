import { createUser, FACTORY_PASSWORD } from '../factories/user.factory';
import { createAuthApp, linkToken, sessionCookieOf } from './auth-app';
import type { AuthApp } from './auth-app';

const HOUR_MS = 60 * 60 * 1000;
const EMAIL = 'ana@example.com';
const NEW_PASSWORD = 'a brand new password';

let context: AuthApp;

beforeAll(async () => {
  context = await createAuthApp();
});

beforeEach(async () => {
  await context.reset();
});

afterAll(async () => {
  await context.app.close();
});

const forgot = (email: string) =>
  context.anonymous().post('/api/v1/auth/password/forgot').send({ email });

const reset = (token: string, password = NEW_PASSWORD) =>
  context.anonymous().post('/api/v1/auth/password/reset').send({ token, password });

const login = (password: string) =>
  context.anonymous().post('/api/v1/auth/login').send({ email: EMAIL, password });

const me = (cookie: string) => context.anonymous().get('/api/v1/auth/me').set('cookie', cookie);

async function requestToken() {
  await forgot(EMAIL).expect(204);
  return linkToken(context.mailer);
}

describe('POST /api/v1/auth/password/forgot', () => {
  test('Deve enviar o link de redefinição para o APP_URL', async () => {
    await createUser(context.dataSource, { email: EMAIL, name: 'Ana Souza' });
    await forgot(' ANA@example.com ').expect(204);
    expect(context.mailer.sent).toEqual([
      {
        to: EMAIL,
        template: 'password-reset',
        data: {
          name: 'Ana Souza',
          link: expect.stringMatching(/^http:\/\/localhost:3001\/redefinir-senha\?token=/),
        },
      },
    ]);
  });

  test('Deve responder 204 sem enviar nada a um email desconhecido', async () => {
    await forgot('nobody@example.com').expect(204);
    expect(context.mailer.sent).toEqual([]);
    expect(await context.dataSource.query('SELECT id FROM auth_tokens')).toEqual([]);
  });

  test('Deve responder 204 mesmo quando o envio falha', async () => {
    await createUser(context.dataSource, { email: EMAIL });
    const send = jest.spyOn(context.mailer, 'send').mockRejectedValue(new Error('smtp down'));
    try {
      await forgot(EMAIL).expect(204);
    } finally {
      send.mockRestore();
    }
  });

  test('Não deve aceitar um email inválido', async () => {
    const response = await forgot('ana').expect(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });
});

describe('POST /api/v1/auth/password/reset', () => {
  test('Deve trocar a senha por um hash argon2id', async () => {
    await createUser(context.dataSource, { email: EMAIL });
    await reset(await requestToken()).expect(204);
    const [user] = await context.dataSource.query('SELECT password_hash FROM users');
    expect(user.password_hash).toMatch(/^\$argon2id\$/);
    await login(NEW_PASSWORD).expect(204);
    await login(FACTORY_PASSWORD).expect(401);
  });

  test('Deve revogar as sessões anteriores e abrir uma nova, só daquele usuário', async () => {
    await createUser(context.dataSource, { email: EMAIL });
    const bia = await createUser(context.dataSource, { email: 'bia@example.com' });
    const older = sessionCookieOf(await login(FACTORY_PASSWORD)) ?? '';
    const other =
      sessionCookieOf(
        await context
          .anonymous()
          .post('/api/v1/auth/login')
          .send({ email: bia.email, password: FACTORY_PASSWORD }),
      ) ?? '';
    const response = await reset(await requestToken()).expect(204);
    await me(older).expect(401);
    await me(sessionCookieOf(response) ?? '').expect(200);
    await me(other).expect(200);
  });

  test('Deve dar uma senha a quem só entrava com o Google', async () => {
    await createUser(context.dataSource, { email: EMAIL, passwordHash: null });
    await reset(await requestToken()).expect(204);
    await login(NEW_PASSWORD).expect(204);
  });

  test('Não deve usar o mesmo link duas vezes', async () => {
    await createUser(context.dataSource, { email: EMAIL });
    const token = await requestToken();
    await reset(token).expect(204);
    const again = await reset(token, 'another password').expect(400);
    expect(again.body.code).toBe('TOKEN_INVALID');
    expect(sessionCookieOf(again)).toBeUndefined();
    await login(NEW_PASSWORD).expect(204);
  });

  test('Não deve aceitar um link pedido antes, depois que a senha foi trocada', async () => {
    await createUser(context.dataSource, { email: EMAIL });
    const older = await requestToken();
    context.mailer.sent.length = 0;
    await reset(await requestToken()).expect(204);
    const response = await reset(older, 'another password').expect(400);
    expect(response.body.code).toBe('TOKEN_INVALID');
    await login(NEW_PASSWORD).expect(204);
  });

  test('Não deve aceitar o link depois de 1 hora', async () => {
    await createUser(context.dataSource, { email: EMAIL });
    const token = await requestToken();
    context.clock.advance(HOUR_MS);
    const response = await reset(token).expect(400);
    expect(response.body.code).toBe('TOKEN_INVALID');
    await login(FACTORY_PASSWORD).expect(204);
  });

  test('Não deve aceitar um token desconhecido', async () => {
    const response = await reset('forged').expect(400);
    expect(response.body.code).toBe('TOKEN_INVALID');
  });

  test('Não deve gastar o link com uma senha curta', async () => {
    await createUser(context.dataSource, { email: EMAIL });
    const token = await requestToken();
    const response = await reset(token, '1234567').expect(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    await reset(token).expect(204);
  });
});

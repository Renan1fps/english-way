import { createHash } from 'node:crypto';
import { AppConfig } from '../../src/common/config';
import { AuthHooks } from '../../src/modules/auth';
import type { UserRegisteredHandler } from '../../src/modules/auth';
import { createUser, FACTORY_PASSWORD } from '../factories/user.factory';
import { createAuthApp, linkToken, sessionCookieOf, tokenOf } from './auth-app';
import type { AuthApp } from './auth-app';

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const registration = { email: 'ana@example.com', password: 'correct horse', name: 'Ana Souza' };

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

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

async function register(body: object = registration) {
  const response = await context.anonymous().post('/api/v1/auth/register').send(body);
  return { response, cookie: sessionCookieOf(response) ?? '' };
}

async function signIn(email?: string) {
  const user = await createUser(context.dataSource, email ? { email } : {});
  const response = await context
    .anonymous()
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: FACTORY_PASSWORD })
    .expect(204);
  return { user, cookie: sessionCookieOf(response) ?? '' };
}

function me(cookie: string) {
  return context.anonymous().get('/api/v1/auth/me').set('cookie', cookie);
}

async function sessionRow(cookie: string) {
  const [row] = await context.dataSource.query(
    `SELECT s.expires_at, u.last_seen_at FROM sessions s
     JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1`,
    [sha256(tokenOf(cookie))],
  );
  return row as { expires_at: Date; last_seen_at: Date };
}

describe('POST /api/v1/auth/register', () => {
  test('Deve criar o usuário e abrir a sessão que responde em /auth/me', async () => {
    const { response, cookie } = await register();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      email: 'ana@example.com',
      name: 'Ana Souza',
      emailVerified: false,
    });
    const current = await me(cookie);
    expect(current.status).toBe(200);
    const teacher = expect.objectContaining({ displayName: 'Ana Souza' });
    expect(current.body).toEqual({ ...response.body, teacher, enrollments: [] });
  });

  test('Deve marcar o cookie como HttpOnly, SameSite=Lax, Path=/ e de 30 dias', async () => {
    const { cookie } = await register();
    const attributes = cookie.split('; ').slice(1);
    expect(attributes).toEqual(
      expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=2592000']),
    );
    expect(attributes).not.toContain('Secure');
  });

  test('Deve marcar o cookie como Secure em produção', async () => {
    const isProduction = jest
      .spyOn(AppConfig.prototype, 'isProduction', 'get')
      .mockReturnValue(true);
    try {
      const { cookie } = await register();
      expect(cookie.split('; ')).toContain('Secure');
    } finally {
      isProduction.mockRestore();
    }
  });

  test('Deve enviar o email de verificação com um link para o APP_URL', async () => {
    await register();
    expect(context.mailer.sent).toEqual([
      {
        to: 'ana@example.com',
        template: 'email-verify',
        data: {
          name: 'Ana Souza',
          link: expect.stringMatching(/^http:\/\/localhost:3001\/verificar-email\?token=/),
        },
      },
    ]);
  });

  test('Não deve gravar a senha nem os tokens em claro', async () => {
    const { cookie } = await register();
    const [user] = await context.dataSource.query('SELECT password_hash FROM users');
    const [session] = await context.dataSource.query('SELECT token_hash FROM sessions');
    const [token] = await context.dataSource.query('SELECT token_hash FROM auth_tokens');
    expect(user.password_hash).toMatch(/^\$argon2id\$/);
    expect(user.password_hash).not.toContain(registration.password);
    expect(session.token_hash).toBe(sha256(tokenOf(cookie)));
    expect(token.token_hash).toBe(sha256(linkToken(context.mailer)));
  });

  test('Não deve registrar o mesmo email, mesmo com outra caixa', async () => {
    await register();
    const { response, cookie } = await register({ ...registration, email: 'ANA@Example.com' });
    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body.code).toBe('EMAIL_TAKEN');
    expect(cookie).toBe('');
    expect(context.mailer.sent).toHaveLength(1);
  });

  test.each([
    ['uma senha curta', { password: '1234567' }],
    ['um email inválido', { email: 'ana' }],
    ['um nome em branco', { name: '   ' }],
    ['um campo desconhecido', { emailVerified: true }],
  ])('Não deve aceitar %s', async (_case, change) => {
    const { response } = await register({ ...registration, ...change });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Deve criar a conta mesmo quando o envio do email falha', async () => {
    const send = jest.spyOn(context.mailer, 'send').mockRejectedValue(new Error('smtp down'));
    try {
      const { response, cookie } = await register();
      expect(response.status).toBe(201);
      await me(cookie).expect(200);
    } finally {
      send.mockRestore();
    }
  });
});

describe('POST /api/v1/auth/login', () => {
  test('Deve entrar com o email em qualquer caixa e abrir uma sessão', async () => {
    const user = await createUser(context.dataSource, { email: 'bia@example.com' });
    const response = await context
      .anonymous()
      .post('/api/v1/auth/login')
      .send({ email: ' BIA@example.com ', password: FACTORY_PASSWORD });
    expect(response.status).toBe(204);
    const current = await me(sessionCookieOf(response) ?? '');
    expect(current.body.id).toBe(user.id);
  });

  test.each([
    ['com a senha errada', 'bia@example.com', 'wrong password'],
    ['com um email desconhecido', 'nobody@example.com', FACTORY_PASSWORD],
    ['numa conta sem senha', 'google@example.com', FACTORY_PASSWORD],
  ])('Não deve entrar %s', async (_case, email, password) => {
    await createUser(context.dataSource, { email: 'bia@example.com' });
    await createUser(context.dataSource, { email: 'google@example.com', passwordHash: null });
    const response = await context.anonymous().post('/api/v1/auth/login').send({ email, password });
    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Unauthorized',
      status: 401,
      code: 'INVALID_CREDENTIALS',
      detail: 'Invalid email or password',
    });
    expect(sessionCookieOf(response)).toBeUndefined();
  });
});

describe('POST /api/v1/auth/logout', () => {
  test('Deve revogar a sessão e limpar o cookie', async () => {
    const { cookie } = await signIn();
    const response = await context.anonymous().post('/api/v1/auth/logout').set('cookie', cookie);
    expect(response.status).toBe(204);
    expect(sessionCookieOf(response)).toContain('th_session=;');
    const after = await me(cookie);
    expect(after.status).toBe(401);
    expect(after.body.code).toBe('UNAUTHENTICATED');
  });

  test('Não deve encerrar as sessões de outro usuário', async () => {
    const ana = await signIn();
    const bia = await signIn();
    await context.anonymous().post('/api/v1/auth/logout').set('cookie', ana.cookie).expect(204);
    const current = await me(bia.cookie);
    expect(current.status).toBe(200);
    expect(current.body.id).toBe(bia.user.id);
  });
});

describe('Sessão', () => {
  test('Não deve aceitar um cookie desconhecido', async () => {
    const response = await me('th_session=forged');
    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
  });

  test('Não deve aceitar uma sessão expirada', async () => {
    const { cookie } = await signIn();
    context.clock.advance(30 * DAY_MS);
    const response = await me(cookie);
    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
  });

  test('Deve renovar a validade e o último acesso no máximo uma vez por hora', async () => {
    const { cookie } = await signIn();
    const created = await sessionRow(cookie);
    context.clock.advance(59 * MINUTE_MS);
    const early = await me(cookie).expect(200);
    expect(sessionCookieOf(early)).toBeUndefined();
    expect(await sessionRow(cookie)).toEqual(created);
    context.clock.advance(2 * MINUTE_MS);
    const later = await me(cookie).expect(200);
    expect(sessionCookieOf(later)).toContain('Max-Age=2592000');
    expect(await sessionRow(cookie)).toEqual({
      expires_at: new Date(context.clock.now().getTime() + 30 * DAY_MS),
      last_seen_at: context.clock.now(),
    });
  });

  test('Deve manter viva além do prazo original uma sessão em uso', async () => {
    const { cookie } = await signIn();
    context.clock.advance(29 * DAY_MS);
    await me(cookie).expect(200);
    context.clock.advance(29 * DAY_MS);
    await me(cookie).expect(200);
  });

  test('Deve guardar o navegador e o endereço do visitante, ignorando um endereço inválido', async () => {
    const user = await createUser(context.dataSource);
    const login = (forwardedFor: string) =>
      context
        .anonymous()
        .post('/api/v1/auth/login')
        .set('user-agent', 'TestBrowser/1.0')
        .set('x-forwarded-for', forwardedFor)
        .send({ email: user.email, password: FACTORY_PASSWORD })
        .expect(204);
    await login('203.0.113.7, 76.76.21.9');
    await login('not-an-address');
    const rows = await context.dataSource.query('SELECT user_agent, ip FROM sessions ORDER BY ip');
    expect(rows).toEqual([
      { user_agent: 'TestBrowser/1.0', ip: '203.0.113.7' },
      { user_agent: 'TestBrowser/1.0', ip: null },
    ]);
  });
});

describe('GET /api/v1/auth/me', () => {
  test('Deve incluir o que os outros módulos contribuem', async () => {
    const isolated = await createAuthApp();
    try {
      isolated.app.get(AuthHooks).addMeContributor({
        contribute: async (userId) => ({ teacher: { userId } }),
      });
      const user = await createUser(isolated.dataSource);
      await isolated.http
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: FACTORY_PASSWORD })
        .expect(204);
      const response = await isolated.http.get('/api/v1/auth/me').expect(200);
      expect(response.body).toMatchObject({ teacher: { userId: user.id }, enrollments: [] });
    } finally {
      await isolated.app.close();
    }
  });
});

describe('Gancho de cadastro', () => {
  async function registerWith(handler: UserRegisteredHandler) {
    const isolated = await createAuthApp();
    try {
      isolated.app.get(AuthHooks).onUserRegistered(handler);
      return await isolated.anonymous().post('/api/v1/auth/register').send(registration);
    } finally {
      await isolated.app.close();
    }
  }

  test('Deve chamar o gancho com o usuário criado, dentro da transação', async () => {
    let seenInside: unknown[] = [];
    const response = await registerWith({
      handle: async (user, manager) => {
        seenInside = await manager.query('SELECT email FROM users WHERE id = $1', [user.id]);
      },
    });
    expect(response.status).toBe(201);
    expect(seenInside).toEqual([{ email: 'ana@example.com' }]);
  });

  test('Não deve criar o usuário quando o gancho falha', async () => {
    const response = await registerWith({
      handle: () => Promise.reject(new Error('teacher not created')),
    });
    expect(response.status).toBe(500);
    expect(await context.dataSource.query('SELECT id FROM users')).toEqual([]);
  });
});

describe('Verificação de email', () => {
  const verify = (token: string) =>
    context.anonymous().post('/api/v1/auth/email/verify').send({ token });
  const resend = (cookie: string) =>
    context.anonymous().post('/api/v1/auth/email/resend').set('cookie', cookie);

  test('Deve verificar o email uma única vez', async () => {
    const { cookie } = await register();
    const token = linkToken(context.mailer);
    await verify(token).expect(204);
    expect((await me(cookie)).body.emailVerified).toBe(true);
    const again = await verify(token);
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('TOKEN_INVALID');
  });

  test('Não deve aceitar o link depois de 48 horas', async () => {
    const { cookie } = await register();
    context.clock.advance(48 * HOUR_MS);
    const response = await verify(linkToken(context.mailer));
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('TOKEN_INVALID');
    expect((await me(cookie)).body.emailVerified).toBe(false);
  });

  test('Deve reenviar um link que funciona', async () => {
    const { cookie } = await register();
    await resend(cookie).expect(204);
    expect(context.mailer.sent).toHaveLength(2);
    await verify(linkToken(context.mailer)).expect(204);
  });

  test('Não deve reenviar para um email já verificado', async () => {
    const { cookie } = await register();
    await verify(linkToken(context.mailer)).expect(204);
    await resend(cookie).expect(204);
    expect(context.mailer.sent).toHaveLength(1);
  });
});

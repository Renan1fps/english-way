import type { EntityManager } from 'typeorm';
import { AuthHooks } from '../../src/modules/auth';
import { GoogleIdentityClient } from '../../src/modules/auth/google/google-identity.client';
import type {
  AuthorizationRequest,
  CodeExchange,
  GoogleIdentity,
} from '../../src/modules/auth/google/google-identity.client';
import { createUser, FACTORY_PASSWORD } from '../factories/user.factory';
import { createAuthApp, linkToken, sessionCookieOf } from './auth-app';
import type { AuthApp } from './auth-app';

const APP_URL = 'http://localhost:3001';
const MINUTE_MS = 60 * 1000;

const identity: GoogleIdentity = {
  sub: 'google-1',
  email: 'ana@example.com',
  name: 'Ana Souza',
  emailVerified: true,
};

class FakeGoogle extends GoogleIdentityClient {
  identity: GoogleIdentity = identity;
  authorization?: AuthorizationRequest;
  readonly exchanges: CodeExchange[] = [];

  authorizationUrl(request: AuthorizationRequest): string {
    this.authorization = request;
    return `https://accounts.google.test/auth?state=${request.state}`;
  }

  async exchange(exchange: CodeExchange): Promise<GoogleIdentity> {
    this.exchanges.push(exchange);
    return this.identity;
  }
}

const google = new FakeGoogle();
const registered = jest.fn<Promise<void>, [unknown, EntityManager]>();
const accepted = jest.fn<Promise<void>, [string, string, EntityManager]>();

let context: AuthApp;

beforeAll(async () => {
  context = await createAuthApp({
    providers: [{ provide: GoogleIdentityClient, useValue: google }],
  });
  context.app.get(AuthHooks).onUserRegistered({ handle: registered });
  context.app.get(AuthHooks).setInviteAcceptor({ accept: accepted });
});

beforeEach(async () => {
  await context.reset();
  google.identity = identity;
  google.exchanges.length = 0;
  registered.mockReset();
  accepted.mockReset();
});

afterAll(async () => {
  await context.app.close();
});

const stateCookieOf = (header: unknown) =>
  (header as string[] | undefined)?.find((cookie) => cookie.startsWith('th_oauth_state=')) ?? '';

async function start(query: Record<string, string> = {}) {
  const response = await context.anonymous().get('/api/v1/auth/google').query(query).expect(302);
  const state = new URL(response.headers.location ?? '').searchParams.get('state') ?? '';
  return { response, state, cookie: stateCookieOf(response.headers['set-cookie']) };
}

function callback(cookie: string, query: Record<string, string>) {
  return context
    .anonymous()
    .get('/api/v1/auth/google/callback')
    .set('cookie', cookie.split(';')[0] ?? '')
    .query(query);
}

/** The whole round trip, with Google approving. */
async function signInWithGoogle(query: Record<string, string> = {}) {
  const { cookie, state } = await start(query);
  return callback(cookie, { code: 'code', state, scope: 'openid', authuser: '0' }).expect(302);
}

const users = () =>
  context.dataSource.query(
    'SELECT id, email, name, google_sub, password_hash, email_verified_at FROM users',
  );

const signInWithPassword = (password: string) =>
  context.anonymous().post('/api/v1/auth/login').send({ email: identity.email, password });

const me = (cookie: string | undefined) =>
  context
    .anonymous()
    .get('/api/v1/auth/me')
    .set('cookie', cookie ?? '');

const sessions = () => context.dataSource.query('SELECT user_id FROM sessions');

describe('GET /api/v1/auth/google', () => {
  test('Deve ir ao Google com um estado assinado, curto e só para o callback', async () => {
    const { response, state, cookie } = await start();
    expect(response.headers.location).toMatch(/^https:\/\/accounts\.google\.test\//);
    expect(state).toBe(google.authorization?.nonce);
    expect(cookie.split('; ')).toEqual(
      expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/api/v1/auth/google']),
    );
    expect(cookie).toContain('Max-Age=600');
  });
});

describe('GET /api/v1/auth/google/callback', () => {
  test('Deve criar o usuário sem senha, torná-lo professor e abrir a sessão', async () => {
    const response = await signInWithGoogle();
    expect(response.headers.location).toBe(`${APP_URL}/app`);
    const [user] = await users();
    expect(user).toMatchObject({
      email: 'ana@example.com',
      name: 'Ana Souza',
      google_sub: 'google-1',
      password_hash: null,
      email_verified_at: context.clock.now(),
    });
    expect(registered).toHaveBeenCalledWith(
      { id: user.id, email: 'ana@example.com', name: 'Ana Souza', emailVerified: true },
      expect.anything(),
    );
    expect(accepted).not.toHaveBeenCalled();
    const me = await context
      .anonymous()
      .get('/api/v1/auth/me')
      .set('cookie', sessionCookieOf(response) ?? '')
      .expect(200);
    expect(me.body.id).toBe(user.id);
  });

  test('Deve enviar ao Google o mesmo verificador PKCE e nonce com que começou', async () => {
    await signInWithGoogle();
    const { codeVerifier, nonce } = google.authorization!;
    expect(google.exchanges).toEqual([{ code: 'code', codeVerifier, nonce }]);
  });

  test('Deve usar o começo do email quando o Google não manda o nome', async () => {
    google.identity = { ...identity, name: undefined };
    await signInWithGoogle();
    expect((await users())[0].name).toBe('ana');
  });

  test('Deve ligar a conta verificada pelo email, mantendo a senha e as sessões', async () => {
    const emailVerifiedAt = new Date('2027-01-01T00:00:00Z');
    const user = await createUser(context.dataSource, {
      email: 'ANA@example.com',
      emailVerifiedAt,
    });
    const older = await signInWithPassword(FACTORY_PASSWORD);
    await signInWithGoogle();
    expect(await users()).toEqual([
      expect.objectContaining({
        id: user.id,
        google_sub: 'google-1',
        password_hash: user.passwordHash,
        email_verified_at: emailVerifiedAt,
      }),
    ]);
    await me(sessionCookieOf(older)).expect(200);
    await signInWithPassword(FACTORY_PASSWORD).expect(204);
    expect(registered).not.toHaveBeenCalled();
  });

  test('Não deve deixar acesso a quem registrou o email sem comprovar que era seu', async () => {
    const password = 'chosen by someone else';
    const registration = await context
      .anonymous()
      .post('/api/v1/auth/register')
      .send({ email: identity.email, password, name: 'Intruder' })
      .expect(201);
    const verification = linkToken(context.mailer);
    await context
      .anonymous()
      .post('/api/v1/auth/password/forgot')
      .send({ email: identity.email })
      .expect(204);
    const resetToken = linkToken(context.mailer);
    const response = await signInWithGoogle();
    await signInWithPassword(password).expect(401);
    await me(sessionCookieOf(registration)).expect(401);
    await me(sessionCookieOf(response)).expect(200);
    expect((await users())[0]).toMatchObject({
      password_hash: null,
      email_verified_at: context.clock.now(),
    });
    await context
      .anonymous()
      .post('/api/v1/auth/email/verify')
      .send({ token: verification })
      .expect(400);
    await context
      .anonymous()
      .post('/api/v1/auth/password/reset')
      .send({ token: resetToken, password })
      .expect(400);
  });

  test('Deve manter a senha redefinida quando o Google entra depois', async () => {
    await createUser(context.dataSource, { email: identity.email });
    await context
      .anonymous()
      .post('/api/v1/auth/password/forgot')
      .send({ email: identity.email })
      .expect(204);
    const reset = await context
      .anonymous()
      .post('/api/v1/auth/password/reset')
      .send({ token: linkToken(context.mailer), password: 'chosen by the owner' })
      .expect(204);
    await signInWithGoogle();
    await signInWithPassword('chosen by the owner').expect(204);
    await me(sessionCookieOf(reset)).expect(200);
  });

  test('Deve entrar pela conta Google já ligada, mesmo que o email tenha mudado', async () => {
    const user = await createUser(context.dataSource, { googleSub: 'google-1' });
    await signInWithGoogle();
    expect(await sessions()).toEqual([{ user_id: user.id }]);
    expect(await users()).toHaveLength(1);
  });

  test('Não deve trocar a conta Google de quem já tem outra', async () => {
    await createUser(context.dataSource, { email: identity.email, googleSub: 'google-0' });
    const response = await signInWithGoogle();
    expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=GOOGLE_ACCOUNT_CONFLICT`);
    expect((await users())[0].google_sub).toBe('google-0');
    expect(await sessions()).toEqual([]);
  });

  test('Deve aceitar o convite sem criar professor', async () => {
    const response = await signInWithGoogle({ invite: 'invite-token' });
    expect(response.headers.location).toBe(`${APP_URL}/aluno`);
    const [user] = await users();
    expect(accepted).toHaveBeenCalledWith(user.id, 'invite-token', expect.anything());
    expect(registered).not.toHaveBeenCalled();
  });

  test('Deve aceitar o convite de quem já tem conta', async () => {
    const user = await createUser(context.dataSource, { email: identity.email });
    await signInWithGoogle({ invite: 'invite-token' });
    expect(accepted).toHaveBeenCalledWith(user.id, 'invite-token', expect.anything());
  });

  test('Não deve criar a conta quando o convite é recusado', async () => {
    accepted.mockRejectedValue(new Error('invite refused'));
    const response = await signInWithGoogle({ invite: 'invite-token' });
    expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=GOOGLE_FAILED`);
    expect(await users()).toEqual([]);
  });

  test('Deve voltar para o next relativo', async () => {
    const response = await signInWithGoogle({ next: '/app/agenda?semana=2' });
    expect(response.headers.location).toBe(`${APP_URL}/app/agenda?semana=2`);
  });

  test.each(['https://evil.example', '//evil.example', '/\\evil.example'])(
    'Não deve sair do app com next=%s',
    async (next) => {
      const response = await signInWithGoogle({ next });
      expect(response.headers.location).toBe(`${APP_URL}/app`);
    },
  );

  test.each([
    ['o cookie adulterado', (cookie: string) => cookie.replace('=', '=x'), {}],
    ['o state de outro pedido', (cookie: string) => cookie, { state: 'forged' }],
    ['o cookie ausente', () => '', {}],
  ])('Não deve entrar com %s', async (_case, change, query) => {
    const { cookie, state } = await start();
    const response = await callback(change(cookie), { code: 'code', state, ...query }).expect(302);
    expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=GOOGLE_STATE_INVALID`);
    expect(sessionCookieOf(response)).toBeUndefined();
    expect(google.exchanges).toEqual([]);
    expect(await users()).toEqual([]);
  });

  test('Não deve aceitar o estado depois de 10 minutos', async () => {
    const { cookie, state } = await start();
    context.clock.advance(10 * MINUTE_MS);
    const response = await callback(cookie, { code: 'code', state }).expect(302);
    expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=GOOGLE_STATE_INVALID`);
  });

  test('Deve descartar o cookie de estado depois do callback', async () => {
    const response = await signInWithGoogle();
    expect(stateCookieOf(response.headers['set-cookie'])).toContain('th_oauth_state=;');
  });

  test.each([
    ['cancelado no Google', { error: 'access_denied' }, 'GOOGLE_CANCELLED'],
    ['sem code', { error: 'server_error' }, 'GOOGLE_FAILED'],
  ])('Não deve entrar quando o pedido volta %s', async (_case, query, code) => {
    const { cookie, state } = await start();
    const response = await callback(cookie, { state, ...query }).expect(302);
    expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=${code}`);
  });

  test('Não deve criar nem ligar conta com email não verificado', async () => {
    const user = await createUser(context.dataSource, { email: identity.email });
    google.identity = { ...identity, emailVerified: false };
    const response = await signInWithGoogle();
    expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=GOOGLE_EMAIL_UNVERIFIED`);
    expect(await users()).toEqual([expect.objectContaining({ id: user.id, google_sub: null })]);
    expect(await sessions()).toEqual([]);
  });

  test('Não deve permitir entrar com senha numa conta criada pelo Google', async () => {
    await signInWithGoogle();
    await context
      .anonymous()
      .post('/api/v1/auth/login')
      .send({ email: identity.email, password: FACTORY_PASSWORD })
      .expect(401);
  });
});

describe('Google sem credenciais', () => {
  test('Deve voltar para /entrar em vez de ir ao Google', async () => {
    const unconfigured = await createAuthApp();
    try {
      const response = await unconfigured.anonymous().get('/api/v1/auth/google').expect(302);
      expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=GOOGLE_UNAVAILABLE`);
    } finally {
      await unconfigured.app.close();
    }
  });
});

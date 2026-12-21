import { createUser, FACTORY_PASSWORD } from '../factories/user.factory';
import { createAuthApp, sessionCookieOf } from './auth-app';
import type { AuthApp } from './auth-app';

const VISITOR = '203.0.113.7';
// What our proxy appends to X-Forwarded-For: the address it saw, Vercel's in production.
const PEER = '76.76.21.9';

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

/** Every request arrives through the same peer; only the address reported before it differs. */
function post(path: string, visitor = VISITOR) {
  return context
    .anonymous()
    .post(`/api/v1/auth/${path}`)
    .set('x-forwarded-for', `${visitor}, ${PEER}`);
}

async function statuses(times: number, send: (index: number) => PromiseLike<{ status: number }>) {
  const results: number[] = [];
  for (let index = 0; index < times; index += 1) {
    results.push((await send(index)).status);
  }
  return results;
}

describe('Limite do login: 5 por minuto por visitante e email', () => {
  const attempt = (email: string, visitor?: string) =>
    post('login', visitor).send({ email, password: 'wrong password' });

  test('Deve responder 429 como problem+json na sexta tentativa', async () => {
    const first = await statuses(5, () => attempt('ana@example.com'));
    const sixth = await attempt('ANA@example.com');
    expect(first).toEqual([401, 401, 401, 401, 401]);
    expect(sixth.status).toBe(429);
    expect(sixth.headers['content-type']).toContain('application/problem+json');
    expect(sixth.body.code).toBe('RATE_LIMITED');
    expect(Number(sixth.headers['retry-after'])).toBeGreaterThan(0);
  });

  test('Não deve bloquear outro email nem outro visitante', async () => {
    await statuses(6, () => attempt('ana@example.com'));
    expect((await attempt('bia@example.com')).status).toBe(401);
    expect((await attempt('ana@example.com', '198.51.100.4')).status).toBe(401);
  });

  test('Não deve deixar um endereço forjado passar do teto de 20 por email', async () => {
    const forged = await statuses(21, (index) => attempt('ana@example.com', `10.0.0.${index}`));
    expect(forged.slice(0, 20)).toEqual(Array(20).fill(401));
    expect(forged[20]).toBe(429);
  });
});

describe('Limite do cadastro: 5 por hora por visitante', () => {
  // Guards run before validation, so an empty body counts without paying for a password hash.
  const attempt = (visitor?: string) => post('register', visitor).send({});

  test('Deve bloquear a sexta tentativa apenas daquele visitante', async () => {
    const first = await statuses(6, () => attempt());
    expect(first).toEqual([400, 400, 400, 400, 400, 429]);
    expect((await attempt('198.51.100.4')).status).toBe(400);
  });

  test('Não deve deixar um endereço forjado passar do teto de 50', async () => {
    const forged = await statuses(51, (index) => attempt(`10.0.0.${index}`));
    expect(forged.slice(0, 50)).toEqual(Array(50).fill(400));
    expect(forged[50]).toBe(429);
  });
});

describe('Limite do reenvio: 3 por hora por email', () => {
  async function signIn() {
    const user = await createUser(context.dataSource);
    const response = await post('login').send({ email: user.email, password: FACTORY_PASSWORD });
    return sessionCookieOf(response) ?? '';
  }

  test('Deve bloquear o quarto reenvio daquele email, de qualquer endereço', async () => {
    const ana = await signIn();
    const bia = await signIn();
    const resend = (cookie: string, visitor?: string) =>
      post('email/resend', visitor).set('cookie', cookie);
    const first = await statuses(3, () => resend(ana));
    expect(first).toEqual([204, 204, 204]);
    expect((await resend(ana, '198.51.100.4')).body.code).toBe('RATE_LIMITED');
    expect((await resend(bia)).status).toBe(204);
    expect(context.mailer.sent).toHaveLength(4);
  });
});

describe('Limite do esqueci a senha: 3 por hora por email', () => {
  const forgot = (email: string, visitor?: string) =>
    post('password/forgot', visitor).send({ email });

  test('Deve bloquear o quarto pedido daquele email, de qualquer endereço', async () => {
    const first = await statuses(3, () => forgot('ana@example.com'));
    expect(first).toEqual([204, 204, 204]);
    expect((await forgot('ANA@example.com', '198.51.100.4')).body.code).toBe('RATE_LIMITED');
    expect((await forgot('bia@example.com')).status).toBe(204);
  });
});

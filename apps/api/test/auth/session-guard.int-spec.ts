import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { createTestApp } from '../utils';

// Adding a route here makes it reachable without a session: do it on purpose.
const PUBLIC_ROUTES = [
  'GET /api/v1/auth/google',
  'GET /api/v1/auth/google/callback',
  'GET /api/v1/auth/invites/:token',
  'GET /api/v1/health',
  'POST /api/v1/auth/email/verify',
  'POST /api/v1/auth/invites/:token/accept',
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/password/forgot',
  'POST /api/v1/auth/password/reset',
  'POST /api/v1/auth/register',
  // Refused in production.
  'POST /api/v1/dev/fake-gateway/charges/:externalChargeId/pay',
  // Answers 404 unless E2E_TEST_ENDPOINTS is on, which production ignores.
  'POST /api/v1/dev/jobs/:name',
  // Authenticated by the signature of the delivery.
  'POST /api/v1/webhooks/payments/:gateway',
  'POST /api/v1/webhooks/subscriptions/:gateway',
];

// Nest mounts its middleware (the request logger) as a catch-all on the bare prefix.
const MIDDLEWARE_PATH = '/api/v1';
// Swagger is served outside Nest's router handlers, and not at all in production.
const DOCS_PREFIX = '/api/v1/docs';

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
const SOME_ID = '0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11';

type Route = { method: (typeof HTTP_METHODS)[number]; path: string };
type Layer = { route?: { path: string; methods: Record<string, boolean> } };

/** A route that nobody marked: it must be private by default. */
@Controller('unmarked')
class UnmarkedController {
  @Get(':id')
  read() {
    return {};
  }
}

function listRoutes(app: NestExpressApplication): Route[] {
  const { stack } = app.getHttpAdapter().getInstance().router as { stack: Layer[] };
  return stack
    .flatMap(({ route }) => (route ? [route] : []))
    .filter(({ path }) => path !== MIDDLEWARE_PATH && !path.startsWith(DOCS_PREFIX))
    .flatMap(({ path, methods }) =>
      HTTP_METHODS.filter((method) => methods[method]).map((method) => ({ method, path })),
    );
}

let app: NestExpressApplication;

beforeAll(async () => {
  ({ app } = await createTestApp({ controllers: [UnmarkedController] }));
  await app.listen(0);
});

afterAll(async () => {
  await app.close();
});

async function call({ method, path }: Route) {
  const url = path.replace(/:\w+/g, SOME_ID);
  const response = await request(app.getHttpServer())[method](url);
  return { route: `${method.toUpperCase()} ${path}`, code: response.body.code as string };
}

test('Não deve deixar nenhuma rota sem @Public() acessível sem sessão', async () => {
  const results = await Promise.all(listRoutes(app).map(call));
  const open = results.filter(({ code }) => code !== 'UNAUTHENTICATED').map(({ route }) => route);
  expect(open.sort()).toEqual(PUBLIC_ROUTES);
  expect(results.map(({ route }) => route)).toEqual(
    expect.arrayContaining(['GET /api/v1/auth/me', 'GET /api/v1/unmarked/:id']),
  );
});

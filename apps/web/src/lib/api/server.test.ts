// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createServerApiClient } from './server';

const incoming = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => incoming.headers }));

const fetch = vi.fn<(request: Request) => Promise<Response>>();

beforeEach(() => {
  vi.stubEnv('API_URL', 'http://api.test:3000');
  fetch.mockReset().mockResolvedValue(new Response(null, { status: 200 }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  incoming.headers = new Headers();
});

test('Deve chamar a API direto, repassando só os cookies do visitante', async () => {
  incoming.headers = new Headers({ cookie: 'th_session=abc', authorization: 'Bearer x' });
  const client = await createServerApiClient();
  await client.GET('/health', { fetch });
  const request = fetch.mock.calls[0]![0];
  expect(request.url).toBe('http://api.test:3000/api/v1/health');
  expect(request.headers.get('cookie')).toBe('th_session=abc');
  expect(request.headers.get('authorization')).toBeNull();
});

test('Não deve enviar o cabeçalho cookie quando o visitante não tem cookies', async () => {
  const client = await createServerApiClient();
  await client.GET('/health', { fetch });
  expect(fetch.mock.calls[0]![0].headers.has('cookie')).toBe(false);
});

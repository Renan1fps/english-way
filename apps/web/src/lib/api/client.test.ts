import { describe, expect, test, vi } from 'vitest';
import { createApiClient } from './client';
import { ApiError, unwrap } from './errors';

const WEB_ORIGIN = 'http://web.test';

// Outside a browser, Request needs an origin to resolve the relative base URL.
class BrowserLikeRequest extends Request {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(typeof input === 'string' ? new URL(input, WEB_ORIGIN) : input, init);
  }
}

function clientAnswering(response: Response) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>().mockResolvedValue(response);
  return { fetch, client: createApiClient({ fetch, Request: BrowserLikeRequest }) };
}

function problem(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

describe('createApiClient', () => {
  test('Deve chamar /api/v1 na própria origem, com cookies', async () => {
    const { fetch, client } = clientAnswering(new Response(null, { status: 200 }));
    await client.GET('/health');
    const request = fetch.mock.calls[0]![0];
    expect(request.url).toBe(`${WEB_ORIGIN}/api/v1/health`);
    expect(request.credentials).toBe('include');
  });
});

describe('unwrap', () => {
  test('Deve devolver o corpo de uma resposta de sucesso', async () => {
    const response = new Response(null, { status: 200 });
    await expect(unwrap(Promise.resolve({ data: { id: '1' }, response }))).resolves.toEqual({
      id: '1',
    });
  });

  test('Deve transformar um problem+json em ApiError', async () => {
    const body = { status: 409, code: 'SLOT_UNAVAILABLE', detail: 'The slot is taken' };
    const { client } = clientAnswering(problem(409, body));
    const error = await unwrap(client.GET('/health')).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'SLOT_UNAVAILABLE',
      detail: 'The slot is taken',
    });
  });

  test.each([
    ['uma página HTML', new Response('<h1>Bad gateway</h1>', { status: 502 })],
    ['um corpo vazio', new Response(null, { status: 502 })],
    ['um JSON sem code', problem(502, { message: 'down' })],
    ['um JSON nulo', problem(502, null)],
  ])('Não deve confiar em %s como problem+json', async (_, response) => {
    const { client } = clientAnswering(response);
    await expect(unwrap(client.GET('/health'))).rejects.toMatchObject({
      status: 502,
      code: 'UNKNOWN',
      detail: undefined,
    });
  });
});

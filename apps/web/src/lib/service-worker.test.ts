import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, vi } from 'vitest';

const source = readFileSync(path.resolve(__dirname, '../../public/sw.js'), 'utf8');
const ORIGIN = 'https://app.test';

/** Runs the worker against a fake scope and says how it answers a request. */
function answer(url: string, init: { method?: string; mode?: string } = {}) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const scope = {
    location: { origin: ORIGIN },
    addEventListener: (name: string, handler: (event: unknown) => void) => {
      handlers[name] = handler;
    },
  };
  const cache = { match: vi.fn().mockResolvedValue('cached'), put: vi.fn(), keys: vi.fn() };
  const caches = { open: vi.fn().mockResolvedValue(cache), match: vi.fn() };
  new Function('self', 'caches', 'fetch', source)(scope, caches, vi.fn().mockResolvedValue('net'));
  const respondWith = vi.fn();
  const request = { method: 'GET', mode: 'cors', ...init, url: new URL(url, ORIGIN).href };
  handlers.fetch!({ request, respondWith });
  return { respondWith, caches };
}

test('Deve servir os arquivos estáticos do cache', async () => {
  const { respondWith } = answer('/_next/static/chunks/app.js');
  await expect(respondWith.mock.calls[0]![0]).resolves.toBe('cached');
});

test.each([
  ['/api/v1/auth/me', {}],
  ['/api/v1/teacher/students', { mode: 'cors' }],
  ['/app?_rsc=1', {}],
  ['/_next/static/a.js', { method: 'POST' }],
  ['https://other.test/_next/static/a.js', {}],
])('Não deve interceptar %s', (url, init) => {
  expect(answer(url, init).respondWith).not.toHaveBeenCalled();
});

test('Deve buscar as páginas na rede, sem guardá-las', async () => {
  const { respondWith, caches } = answer('/app', { mode: 'navigate' });
  await expect(respondWith.mock.calls[0]![0]).resolves.toBe('net');
  expect(caches.open).not.toHaveBeenCalled();
});

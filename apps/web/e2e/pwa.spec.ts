import { expect, signUp, test } from './fixtures';

// Lighthouse no longer audits PWAs; this asks Chrome what it asks itself before offering to
// install. The service worker is only registered by the production build.

test('Deve ser instalável, sem guardar dados no cache', async ({ page }) => {
  await signUp(page, 'pwa');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Primeiros passos' })).toBeVisible();

  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  // Playwright's contexts are incognito, which is the one reason that does not count.
  const errors = installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito');
  expect(errors).toEqual([]);

  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return requests.flat().map((request) => new URL(request.url).pathname);
  });
  expect(cached.some((path) => path.startsWith('/_next/static/'))).toBe(true);
  const allowed = /^\/(_next\/static\/|icons\/|offline\.html$)/;
  expect(cached.filter((path) => !allowed.test(path))).toEqual([]);
});

test('Deve enviar os cabeçalhos de segurança e os links legais', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text());
  });

  const response = await page.goto('/cadastro');

  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(response?.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  await page.getByRole('link', { name: 'Política de privacidade' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidade');
  expect(violations).toEqual([]);
});

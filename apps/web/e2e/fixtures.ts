import { randomInt } from 'node:crypto';
import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test';

export const PASSWORD = 'senha-segura-123';

const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025';

// Sign-up is limited to 5 an hour per visitor address, so each test visits from its own.
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, provide) => {
    const address = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
    await provide({ ...extraHTTPHeaders, 'x-forwarded-for': address });
  },
});

export { expect };

export async function signUp(page: Page, prefix: string): Promise<string> {
  const email = `${prefix}-${Date.now()}@example.com`;
  await page.goto('/cadastro');
  await page.getByLabel('Nome').fill('Professora Exemplo');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/app$/);
  return email;
}

/** Calls the API with the session of the context, and fails the test on an error. */
export async function send(
  client: APIRequestContext,
  path: string,
  data?: object,
  method = data ? 'POST' : 'GET',
) {
  const response = await client.fetch(`/api/v1${path}`, { method, data });
  const text = await response.text();
  expect(response.ok(), `${method} ${path}: ${response.status()} ${text}`).toBeTruthy();
  return text ? JSON.parse(text) : undefined;
}

/** Runs a scheduled job now, through the endpoint that only the test stack has. */
export async function runJob(client: APIRequestContext, name: string) {
  const response = await client.post(`/api/v1/dev/jobs/${name}`);
  expect(response.status(), `job ${name}: is E2E_TEST_ENDPOINTS set?`).toBe(204);
}

// The worker takes one email from the queue at a time, so a busy run makes this wait.
const MAIL_TIMEOUT_MS = 60_000;

/** The link in the latest email to the address, which the worker delivers to Mailpit. */
export async function mailedLink(
  client: APIRequestContext,
  to: string,
  pattern: RegExp,
): Promise<string> {
  let link = '';
  await expect(async () => {
    const search = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`;
    const { messages } = await (await client.get(search)).json();
    for (const { ID } of messages) {
      const message = await (await client.get(`${MAILPIT_URL}/api/v1/message/${ID}`)).json();
      link ||= pattern.exec(message.Text)?.[0] ?? '';
    }
    expect(link, `no email with a link for ${to}`).not.toBe('');
  }).toPass({ timeout: MAIL_TIMEOUT_MS });
  return link;
}

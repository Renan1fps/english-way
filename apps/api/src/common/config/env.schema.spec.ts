import { validateEnv } from './env.schema';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  DATABASE_DIRECT_URL: 'postgresql://user:pass@localhost:5432/db',
  APP_URL: 'http://localhost:3001',
  API_URL: 'http://localhost:3000',
  SESSION_SECRET: 's'.repeat(32),
  ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
};

test('Deve aplicar os valores padrão das variáveis opcionais', () => {
  const env = validateEnv({ ...validEnv, SENTRY_DSN: '' });
  expect(env).toMatchObject({ NODE_ENV: 'development', PORT: 3000, LOG_LEVEL: 'info' });
  expect(env.MAIL_DRIVER).toBe('console');
  expect(env.TRIAL_DAYS).toBe(14);
  expect(env.SENTRY_DSN).toBeUndefined();
});

test('Deve iniciar com as variáveis do Google vazias, como no .env.example', () => {
  const empty = { GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', GOOGLE_REDIRECT_URI: '' };
  expect(validateEnv({ ...validEnv, ...empty }).GOOGLE_REDIRECT_URI).toBeUndefined();
});

test.each([
  'DATABASE_URL',
  'DATABASE_DIRECT_URL',
  'APP_URL',
  'API_URL',
  'SESSION_SECRET',
  'ENCRYPTION_KEY',
])('Não deve iniciar sem a variável %s', (name) => {
  expect(() => validateEnv({ ...validEnv, [name]: undefined })).toThrow(name);
});

test.each([
  ['DATABASE_URL', 'not-a-url'],
  ['SESSION_SECRET', 'short'],
  ['ENCRYPTION_KEY', Buffer.alloc(16).toString('base64')],
  ['ENCRYPTION_KEY', 'not base64 at all'],
  ['PORT', 'abc'],
  ['GOOGLE_REDIRECT_URI', 'not-a-url'],
  ['LOG_LEVEL', 'loud'],
  ['MAIL_DRIVER', 'smtp'],
  ['TRIAL_DAYS', '0'],
  ['TRIAL_DAYS', 'two weeks'],
])('Não deve aceitar %s com o valor inválido "%s"', (name, value) => {
  expect(() => validateEnv({ ...validEnv, [name]: value })).toThrow(name);
});

test('Deve usar o plano mensal e 7 dias de carência quando não configurados', () => {
  const env = validateEnv({ ...validEnv, SUBSCRIPTION_PLANS: '' });
  expect(env.SUBSCRIPTION_PLANS).toEqual([{ id: 'mensal', priceCents: 4990, interval: 'month' }]);
  expect(env.SUBSCRIPTION_GRACE_DAYS).toBe(7);
});

test('Deve ler os planos de SUBSCRIPTION_PLANS', () => {
  const plans = [{ id: 'anual', priceCents: 49900, interval: 'year' }];
  const env = validateEnv({ ...validEnv, SUBSCRIPTION_PLANS: JSON.stringify(plans) });
  expect(env.SUBSCRIPTION_PLANS).toEqual(plans);
});

test.each([
  'não é json',
  '{}',
  '[]',
  '[{"id":"a","priceCents":0,"interval":"month"}]',
  '[{"id":"a","priceCents":10.5,"interval":"month"}]',
  '[{"id":"a","priceCents":10,"interval":"week"}]',
  '[{"id":"a","priceCents":10,"interval":"month"},{"id":"a","priceCents":20,"interval":"year"}]',
])('Não deve aceitar SUBSCRIPTION_PLANS %s', (value) => {
  expect(() => validateEnv({ ...validEnv, SUBSCRIPTION_PLANS: value })).toThrow(
    'SUBSCRIPTION_PLANS',
  );
});

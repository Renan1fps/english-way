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

const abacatepayEnv = {
  SUBSCRIPTION_BILLING_PROVIDER: 'abacatepay',
  ABACATEPAY_API_KEY: 'abc_dev_key',
  ABACATEPAY_WEBHOOK_SECRET: 'w'.repeat(32),
  ABACATEPAY_PRODUCT_INICIO: 'prod_1',
  ABACATEPAY_PRODUCT_PROFISSIONAL: 'prod_2',
  ABACATEPAY_PRODUCT_SEM_LIMITE: 'prod_3',
};

test('Deve cobrar as assinaturas pelo provedor falso e dar 7 dias de carência por padrão', () => {
  const env = validateEnv(validEnv);
  expect(env.SUBSCRIPTION_BILLING_PROVIDER).toBe('fake');
  expect(env.ABACATEPAY_METHODS).toEqual(['CARD']);
  expect(env.SUBSCRIPTION_GRACE_DAYS).toBe(7);
});

test('Deve ler a configuração da AbacatePay, com os métodos escolhidos', () => {
  const env = validateEnv({ ...validEnv, ...abacatepayEnv, ABACATEPAY_METHODS: 'CARD, PIX' });
  expect(env.ABACATEPAY_METHODS).toEqual(['CARD', 'PIX']);
});

test.each(Object.keys(abacatepayEnv).filter((name) => name.startsWith('ABACATEPAY_')))(
  'Não deve iniciar com a AbacatePay sem %s',
  (name) => {
    const env = { ...validEnv, ...abacatepayEnv, [name]: '' };
    expect(() => validateEnv(env)).toThrow(name);
  },
);

test.each([
  ['ABACATEPAY_WEBHOOK_SECRET', 'curto'],
  ['ABACATEPAY_METHODS', 'BOLETO'],
  ['SUBSCRIPTION_BILLING_PROVIDER', 'outro'],
])('Não deve aceitar %s igual a %s', (name, value) => {
  expect(() => validateEnv({ ...validEnv, ...abacatepayEnv, [name]: value })).toThrow(name);
});

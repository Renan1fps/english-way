export function buildTestEnv(databaseUrl: string): Record<string, string> {
  return {
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    DATABASE_DIRECT_URL: databaseUrl,
    APP_URL: 'http://localhost:3001',
    API_URL: 'http://localhost:3000',
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
    ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    MAIL_DRIVER: 'memory',
    PLATFORM_PAYMENTS_ENABLED: 'true',
    FAKE_GATEWAY_SECRET: 'test-fake-gateway-secret',
    SENTRY_DSN: '',
    LOG_LEVEL: 'silent',
  };
}

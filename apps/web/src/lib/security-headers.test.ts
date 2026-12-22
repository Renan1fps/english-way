import { expect, test } from 'vitest';
import { contentSecurityPolicy, securityHeaders } from './security-headers';

const PRODUCTION = { isDevelopment: false };

test('Deve negar frames e restringir as origens', () => {
  const policy = contentSecurityPolicy(PRODUCTION);
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("connect-src 'self';");
  expect(policy).not.toContain('unsafe-eval');
});

test('Deve liberar só o storage e o Sentry configurados', () => {
  const policy = contentSecurityPolicy({
    ...PRODUCTION,
    storageOrigin: 'https://bucket.example.com/path',
    sentryDsn: 'https://key@o1.ingest.sentry.io/2',
  });
  expect(policy).toContain(
    "connect-src 'self' https://bucket.example.com https://o1.ingest.sentry.io;",
  );
});

test('Deve enviar a referrer policy', () => {
  expect(securityHeaders(PRODUCTION)).toContainEqual({
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  });
});

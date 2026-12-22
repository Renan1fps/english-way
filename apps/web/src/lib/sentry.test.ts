import { expect, test } from 'vitest';
import { scrubSecrets } from './sentry';

test.each([
  ['https://app.test/convite/s3cr3t', 'https://app.test/convite/[REDACTED]'],
  ['/redefinir-senha?token=s3cr3t&x=1', '/redefinir-senha?token=[REDACTED]&x=1'],
  ['/api/v1/auth/invites/s3cr3t/accept', '/api/v1/auth/invites/[REDACTED]/accept'],
])('Deve mascarar %s', (url, masked) => {
  expect(scrubSecrets({ request: { url } })).toEqual({ request: { url: masked } });
});

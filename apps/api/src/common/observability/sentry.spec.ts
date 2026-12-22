import * as Sentry from '@sentry/nestjs';
import { initSentry } from './sentry';

jest.mock('@sentry/nestjs', () => ({ init: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
});

test.each([{}, { SENTRY_DSN: '' }])('Não deve iniciar o Sentry sem DSN (%o)', (env) => {
  initSentry(env);
  expect(Sentry.init).not.toHaveBeenCalled();
});

test('Deve identificar a release pelo GIT_SHA sem coletar dados sensíveis', () => {
  initSentry({ SENTRY_DSN: 'https://key@sentry.test/1', GIT_SHA: 'abc123' });
  expect(Sentry.init).toHaveBeenCalledWith(
    expect.objectContaining({
      dsn: 'https://key@sentry.test/1',
      release: 'abc123',
      dataCollection: expect.objectContaining({ cookies: false, httpBodies: [] }),
    }),
  );
});

test.each(['beforeSend', 'beforeSendTransaction', 'beforeBreadcrumb'] as const)(
  'Deve mascarar o token do convite em %s',
  (hook) => {
    initSentry({ SENTRY_DSN: 'https://key@sentry.test/1' });
    const options = jest.mocked(Sentry.init).mock.calls[0]?.[0] ?? {};
    const scrub = options[hook] as (value: object) => object;
    const scrubbed = scrub({ url: 'http://api.test/api/v1/auth/invites/s3cr3t' });
    expect(scrubbed).toEqual({ url: 'http://api.test/api/v1/auth/invites/[REDACTED]' });
  },
);

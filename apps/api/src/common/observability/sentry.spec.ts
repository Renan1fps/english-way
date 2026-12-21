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

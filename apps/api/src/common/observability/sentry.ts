import * as Sentry from '@sentry/nestjs';

/** Does nothing unless SENTRY_DSN is set. */
export function initSentry(env: NodeJS.ProcessEnv): void {
  if (!env.SENTRY_DSN) return;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    release: env.GIT_SHA || undefined,
    environment: env.NODE_ENV ?? 'development',
    // The SDK collects all of these by default, and they carry passwords, tokens and tax ids.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
  });
}

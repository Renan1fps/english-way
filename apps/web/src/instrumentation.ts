import * as Sentry from '@sentry/nextjs';
import { sentryOptions } from '@/lib/sentry';

export function register(): void {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) Sentry.init(sentryOptions());
}

export const onRequestError = Sentry.captureRequestError;

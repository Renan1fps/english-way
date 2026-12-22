// Invite links, and the tokens of the verification and reset links, open an account.
const SECRET_PATTERNS = [
  /((?:auth\/invites|convite)(?:\/|%2F))[^/?#&%\s"'\\]+/gi,
  /([?&](?:invite|token|code|state)=)[^&#\s"'\\]+/gi,
];
const MASK = '[REDACTED]';

/** Masks every string inside a JSON-like value, such as a Sentry event. */
export function scrubSecrets<T>(value: T): T {
  const text = SECRET_PATTERNS.reduce(
    (json, pattern) => json.replace(pattern, `$1${MASK}`),
    JSON.stringify(value),
  );
  return JSON.parse(text) as T;
}

/** The same precautions as the API: no bodies, cookies, headers or user data. */
export function sentryOptions() {
  return {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || undefined,
    enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
    beforeSend: <Event>(event: Event) => scrubSecrets(event),
    beforeSendTransaction: <Event>(event: Event) => scrubSecrets(event),
    beforeBreadcrumb: <Breadcrumb>(breadcrumb: Breadcrumb) => scrubSecrets(breadcrumb),
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
  };
}

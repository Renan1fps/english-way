// The token in `/auth/invites/<token>`, `/convite/<token>` (also URL encoded, inside `next`) and
// `?invite=<token>`. Anyone holding it can link an account to the student.
const INVITE_PATH_TOKEN = /((?:auth\/invites|convite)(?:\/|%2F))[^/?#&%\s"'\\]+/gi;
const INVITE_QUERY_TOKEN = /([?&]invite=)[^&#\s"'\\]+/gi;
// The secret a payment provider appends to the webhook address.
const WEBHOOK_QUERY_SECRET = /([?&]webhookSecret=)[^&#\s"'\\]+/gi;
const MASK = '[REDACTED]';

export function maskInviteTokens(text: string): string {
  return [INVITE_PATH_TOKEN, INVITE_QUERY_TOKEN, WEBHOOK_QUERY_SECRET].reduce(
    (masked, pattern) => masked.replace(pattern, `$1${MASK}`),
    text,
  );
}

/** Every string inside a JSON-like value, such as a Sentry event. */
export function maskInviteTokensDeep<T>(value: T): T {
  return JSON.parse(maskInviteTokens(JSON.stringify(value))) as T;
}

type LoggedRequest = {
  query?: Record<string, unknown>;
  params?: unknown;
  [field: string]: unknown;
};

function maskQuery(query: Record<string, unknown>): Record<string, unknown> {
  const entries = Object.entries(query).map(([name, value]) => {
    const isSecret = name === 'invite' || name === 'webhookSecret';
    return [name, isSecret ? MASK : value];
  });
  return Object.fromEntries(entries);
}

/** The request as pino logs it. `params` repeats the path in pieces, which no pattern can find. */
export function maskRequest({ query, ...request }: LoggedRequest) {
  delete request.params;
  const safeQuery = query && maskQuery(query);
  return maskInviteTokensDeep({ ...request, query: safeQuery });
}

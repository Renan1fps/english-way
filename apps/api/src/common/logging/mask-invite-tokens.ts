// The token in `/auth/invites/<token>`, `/convite/<token>` (also URL encoded, inside `next`) and
// `?invite=<token>`. Anyone holding it can link an account to the student.
const INVITE_PATH_TOKEN = /((?:auth\/invites|convite)(?:\/|%2F))[^/?#&%\s"'\\]+/gi;
const INVITE_QUERY_TOKEN = /([?&]invite=)[^&#\s"'\\]+/gi;
const MASK = '[REDACTED]';

export function maskInviteTokens(text: string): string {
  return text.replace(INVITE_PATH_TOKEN, `$1${MASK}`).replace(INVITE_QUERY_TOKEN, `$1${MASK}`);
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

/** The request as pino logs it. `params` repeats the path in pieces, which no pattern can find. */
export function maskRequest({ query, ...request }: LoggedRequest) {
  delete request.params;
  const safeQuery = query?.invite ? { ...query, invite: MASK } : query;
  return maskInviteTokensDeep({ ...request, query: safeQuery });
}

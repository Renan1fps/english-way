import { createHmac, timingSafeEqual } from 'node:crypto';

export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

// Separates this signature from any other made with the same secret.
const SIGN_IN_PURPOSE = 'google-oauth-state';

/** What has to survive the trip to Google, in a cookie only this browser holds. */
export type OAuthState = {
  nonce: string;
  codeVerifier: string;
  expiresAt: number;
  invite?: string;
  next?: string;
};

function signatureOf(body: string, secret: string, purpose: string): Buffer {
  return createHmac('sha256', secret).update(`${purpose}.${body}`).digest();
}

/** Another flow passes its own `purpose`, so that neither accepts the other's cookie. */
export function signState<T extends { expiresAt: number }>(
  state: T,
  secret: string,
  purpose = SIGN_IN_PURPOSE,
): string {
  const body = Buffer.from(JSON.stringify(state)).toString('base64url');
  return `${body}.${signatureOf(body, secret, purpose).toString('base64url')}`;
}

/** The state of an untampered and unexpired cookie, otherwise null. */
export function readState<T extends { expiresAt: number } = OAuthState>(
  cookie: string,
  { secret, now, purpose = SIGN_IN_PURPOSE }: { secret: string; now: Date; purpose?: string },
): T | null {
  const [body = '', signature = ''] = cookie.split('.');
  const expected = signatureOf(body, secret, purpose);
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const state = JSON.parse(Buffer.from(body, 'base64url').toString()) as T;
  return state.expiresAt > now.getTime() ? state : null;
}

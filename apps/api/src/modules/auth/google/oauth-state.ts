import { createHmac, timingSafeEqual } from 'node:crypto';

export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

// Separates this signature from any other made with the same secret.
const PURPOSE = 'google-oauth-state';

/** What has to survive the trip to Google, in a cookie only this browser holds. */
export type OAuthState = {
  nonce: string;
  codeVerifier: string;
  expiresAt: number;
  invite?: string;
  next?: string;
};

function signatureOf(body: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`${PURPOSE}.${body}`).digest();
}

export function signState(state: OAuthState, secret: string): string {
  const body = Buffer.from(JSON.stringify(state)).toString('base64url');
  return `${body}.${signatureOf(body, secret).toString('base64url')}`;
}

/** The state of an untampered and unexpired cookie, otherwise null. */
export function readState(
  cookie: string,
  { secret, now }: { secret: string; now: Date },
): OAuthState | null {
  const [body = '', signature = ''] = cookie.split('.');
  const expected = signatureOf(body, secret);
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const state = JSON.parse(Buffer.from(body, 'base64url').toString()) as OAuthState;
  return state.expiresAt > now.getTime() ? state : null;
}

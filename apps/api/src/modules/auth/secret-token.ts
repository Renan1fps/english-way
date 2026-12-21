import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

/** Session and single-use tokens. The client holds the token; the database only its hash. */
export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

import { createHmac, timingSafeEqual } from 'node:crypto';

export const SECRET_HEADER = 'x-webhook-secret';
export const SIGNATURE_HEADER = 'x-webhook-signature';

/**
 * AbacatePay's own key, the same for every account and published in its documentation. The
 * signature shows that the body is intact; the secret is what shows who sent it.
 * https://docs.abacatepay.com/pages/notificacoes/seguranca
 */
export const ABACATEPAY_PUBLIC_KEY =
  't9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiDkMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9';

export function signBody(rawBody: Buffer): string {
  return createHmac('sha256', ABACATEPAY_PUBLIC_KEY).update(rawBody).digest('base64');
}

function isSame(received: string, expected: string): boolean {
  const [a, b] = [Buffer.from(received), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Both proofs are needed, each compared in constant time. */
export function isFromAbacatePay(
  { headers, rawBody }: { headers: Record<string, string>; rawBody: Buffer },
  secret: string,
): boolean {
  const hasSecret = isSame(headers[SECRET_HEADER] ?? '', secret);
  const isIntact = isSame(headers[SIGNATURE_HEADER] ?? '', signBody(rawBody));
  return hasSecret && isIntact;
}

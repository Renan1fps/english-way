import type { Request } from 'express';
import { isIP } from 'node:net';

// An IPv6 zone id ("%eth0") passes isIP but not PostgreSQL's inet type.
function toAddress(value: string | undefined): string | null {
  const address = value?.split('%')[0]?.trim() ?? '';
  return isIP(address) ? address : null;
}

/** The address our own reverse proxy saw (`trust proxy` is one hop). Callers cannot forge it. */
export function peerAddress(request: Request): string | null {
  return toAddress(request.ip);
}

/**
 * The visitor's own address. Behind the Vercel rewrite plus the PaaS proxy, `req.ip` is Vercel's,
 * and Vercel reports the visitor first in X-Forwarded-For. A caller that reaches the API directly
 * can forge it, so never rely on it alone to limit abuse.
 */
export function visitorAddress(request: Request): string | null {
  const forwarded = request.get('x-forwarded-for')?.split(',')[0];
  return toAddress(forwarded) ?? peerAddress(request);
}

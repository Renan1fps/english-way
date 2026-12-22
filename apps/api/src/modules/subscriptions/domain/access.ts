import type { SubscriptionStatus } from './status';

export type AccessDecision = 'allow' | 'warn' | 'deny';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Past due is the grace period: everything works, with a warning. Canceled only reads. */
export function decideAccess(status: SubscriptionStatus, method: string): AccessDecision {
  if (status === 'past_due') return 'warn';
  if (status === 'canceled' && !READ_METHODS.has(method)) return 'deny';
  return 'allow';
}

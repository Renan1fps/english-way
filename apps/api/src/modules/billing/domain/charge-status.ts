export const CHARGE_STATUSES = ['pending', 'paid', 'overdue', 'canceled'] as const;

export type ChargeStatus = (typeof CHARGE_STATUSES)[number];

export type ChargeEvent = 'pay' | 'cancel' | 'mark_overdue';

export type ChargeTransition =
  { ok: true; status: ChargeStatus } | { ok: false; reason: 'paid' | 'canceled' | 'overdue' };

const NEXT_STATUS: Record<ChargeEvent, ChargeStatus> = {
  pay: 'paid',
  cancel: 'canceled',
  mark_overdue: 'overdue',
};

/**
 * `paid` and `canceled` are final. An open charge (`pending` or `overdue`) can be paid or
 * canceled, and only a pending one becomes overdue. A refusal names the status that blocks it.
 */
export function transitionCharge(status: ChargeStatus, event: ChargeEvent): ChargeTransition {
  if (status === 'paid' || status === 'canceled') return { ok: false, reason: status };
  if (status === 'overdue' && event === 'mark_overdue') return { ok: false, reason: status };
  return { ok: true, status: NEXT_STATUS[event] };
}

export type BillingStanding = 'em_dia' | 'pendente' | 'atrasado';

/** How a student stands, given the statuses of all their charges. */
export function billingStanding(statuses: ChargeStatus[]): BillingStanding {
  if (statuses.includes('overdue')) return 'atrasado';
  return statuses.includes('pending') ? 'pendente' : 'em_dia';
}

export const OPEN_CHARGE_STATUSES: ChargeStatus[] = ['pending', 'overdue'];

/** Still owed, so it can be paid or canceled. */
export function isOpenCharge(status: ChargeStatus): boolean {
  return OPEN_CHARGE_STATUSES.includes(status);
}

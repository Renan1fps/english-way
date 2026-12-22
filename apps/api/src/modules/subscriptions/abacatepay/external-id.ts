import { isUUID } from 'class-validator';
import { findPlan } from '../../teachers';
import type { PlanId } from '../../teachers';

const PREFIX = 'teacherhub';

export type CheckoutReference = { teacherId: string; planId: PlanId };

/**
 * What ties a provider checkout, and every event of its subscription, back to a teacher. The nonce
 * matters: AbacatePay answers a repeated `externalId` with the earlier checkout.
 */
export function toExternalId({ teacherId, planId }: CheckoutReference, nonce: string): string {
  return [PREFIX, teacherId, planId, nonce].join(':');
}

/** Null for a checkout that was not opened here. */
export function readExternalId(externalId: unknown): CheckoutReference | null {
  if (typeof externalId !== 'string') return null;
  const [prefix, teacherId = '', planId = ''] = externalId.split(':');
  const plan = findPlan(planId);
  if (prefix !== PREFIX || !isUUID(teacherId) || !plan) return null;
  return { teacherId, planId: plan.id };
}

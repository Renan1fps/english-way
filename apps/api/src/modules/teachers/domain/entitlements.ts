import { findPlan, PLAN_FEATURES } from './plans';
import type { PlanFeature, PlanId } from './plans';

export type Entitlements = {
  studentLimit: number | null;
  features: readonly PlanFeature[];
};

export type PlanHolder = {
  subscriptionStatus: 'trialing' | 'active' | 'past_due' | 'canceled';
  /** Null until the first subscription. */
  subscriptionPlan: PlanId | null;
};

const EVERYTHING: Entitlements = { studentLimit: null, features: PLAN_FEATURES };
const NOTHING: Entitlements = { studentLimit: 0, features: [] };

/**
 * The trial unlocks everything, and so does the grace period of a trial that ended without a
 * subscription. A subscriber gets their plan. A canceled account only reads.
 */
export function entitlementsOf({ subscriptionStatus, subscriptionPlan }: PlanHolder): Entitlements {
  if (subscriptionStatus === 'canceled') return NOTHING;
  if (subscriptionStatus === 'trialing' || !subscriptionPlan) return EVERYTHING;
  return findPlan(subscriptionPlan) ?? EVERYTHING;
}

export function hasFeature(holder: PlanHolder, feature: PlanFeature): boolean {
  return entitlementsOf(holder).features.includes(feature);
}

/** Whether a roster of this many active students fits the plan. */
export function fitsStudentLimit(holder: PlanHolder, activeStudents: number): boolean {
  const { studentLimit } = entitlementsOf(holder);
  return studentLimit === null || activeStudents <= studentLimit;
}

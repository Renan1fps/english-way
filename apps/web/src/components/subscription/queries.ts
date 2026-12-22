'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';

export type Subscription = components['schemas']['SubscriptionDto'];
export type Plan = Subscription['plans'][number];
export type PlanFeature = Subscription['features'][number];

export const SUBSCRIPTION_KEY = ['subscription'];

export function useSubscription(refetchInterval: number | false = false) {
  return useQuery({
    queryKey: SUBSCRIPTION_KEY,
    queryFn: () => unwrap(api.GET('/teacher/subscription')),
    refetchInterval,
  });
}

/**
 * Whether the plan leaves a feature out. A canceled account is not: there the whole app is read
 * only, and the banner already says so. While unknown, nothing is hidden: the API decides.
 */
export function useIsOutsidePlan(feature: PlanFeature): boolean {
  const { data } = useSubscription();
  if (!data?.features || data.status === 'canceled') return false;
  return !data.features.includes(feature);
}

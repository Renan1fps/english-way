import type { Policy, PolicyOverride } from './domain/policy';
import type { PolicyRecord } from './entities/policy-record.entity';

/** Every policy column, so that writing them replaces whatever the row had. */
export function toColumns(values: PolicyOverride) {
  return {
    cancellationNoticeHours: values.cancellationNoticeHours ?? null,
    lateCancelCountsAsGiven: values.lateCancelCountsAsGiven ?? null,
    makeupsPerMonth: values.makeupsPerMonth ?? null,
    makeupExpiryDays: values.makeupExpiryDays ?? null,
    packCreditExpiryDays: values.packCreditExpiryDays ?? null,
    packCreditExpirySet: values.packCreditExpiryDays !== undefined,
  };
}

/** A NULL column is not overridden, except pack expiry, which its flag decides. */
export function toOverride(record: PolicyRecord): PolicyOverride {
  const columns: Record<keyof Policy, Policy[keyof Policy] | undefined> = {
    cancellationNoticeHours: record.cancellationNoticeHours ?? undefined,
    lateCancelCountsAsGiven: record.lateCancelCountsAsGiven ?? undefined,
    makeupsPerMonth: record.makeupsPerMonth ?? undefined,
    makeupExpiryDays: record.makeupExpiryDays ?? undefined,
    packCreditExpiryDays: record.packCreditExpirySet ? record.packCreditExpiryDays : undefined,
  };
  return Object.fromEntries(Object.entries(columns).filter(([, value]) => value !== undefined));
}

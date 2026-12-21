import { PolicyInvalidError } from './policy-invalid.error';

export interface Policy {
  cancellationNoticeHours: number;
  lateCancelCountsAsGiven: boolean;
  makeupsPerMonth: number;
  makeupExpiryDays: number;
  packCreditExpiryDays: number | null;
}

export type PolicyOverride = Partial<Policy>;

const MS_PER_HOUR = 3_600_000;

/**
 * An override field that is `undefined` inherits the default. `null` is a value only for
 * `packCreditExpiryDays` (pack credits never expire); on any other field it is invalid.
 */
export function resolvePolicy(defaults: Policy, override: PolicyOverride = {}): Policy {
  const pick = <K extends keyof Policy>(key: K): Policy[K] => {
    const value = override[key];
    return value === undefined ? defaults[key] : value;
  };
  const policy: Policy = {
    cancellationNoticeHours: pick('cancellationNoticeHours'),
    lateCancelCountsAsGiven: pick('lateCancelCountsAsGiven'),
    makeupsPerMonth: pick('makeupsPerMonth'),
    makeupExpiryDays: pick('makeupExpiryDays'),
    packCreditExpiryDays: pick('packCreditExpiryDays'),
  };
  assertValidPolicy(policy);
  return policy;
}

function assertValidPolicy(policy: Policy): void {
  assertNonNegativeInteger('cancellationNoticeHours', policy.cancellationNoticeHours);
  assertNonNegativeInteger('makeupsPerMonth', policy.makeupsPerMonth);
  assertNonNegativeInteger('makeupExpiryDays', policy.makeupExpiryDays);
  if (policy.packCreditExpiryDays !== null) {
    assertNonNegativeInteger('packCreditExpiryDays', policy.packCreditExpiryDays);
  }
  if (typeof policy.lateCancelCountsAsGiven !== 'boolean') {
    throw new PolicyInvalidError('lateCancelCountsAsGiven', 'a boolean');
  }
}

function assertNonNegativeInteger(field: keyof Policy, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new PolicyInvalidError(field, 'a non-negative integer');
  }
}

export type CancellationOutcome =
  | { kind: 'on_time'; grantsMakeup: boolean; refundsPackCredit: boolean }
  | { kind: 'late'; countsAsGiven: boolean };

type CancellationInput = {
  policy: Policy;
  lessonStartsAt: Date;
  canceledAt: Date;
  canceledBy: 'student' | 'teacher';
  makeupsGrantedThisMonth: number;
};

export function evaluateCancellation(args: CancellationInput): CancellationOutcome {
  // The student is never penalized for the teacher's cancellation, even after the lesson
  // started, and its make-up does not depend on the monthly allowance.
  if (args.canceledBy === 'teacher') {
    return { kind: 'on_time', grantsMakeup: true, refundsPackCredit: true };
  }
  // Notice exactly at the boundary is on time. After the lesson started the notice is
  // negative, so it is always late.
  const noticeMs = args.lessonStartsAt.getTime() - args.canceledAt.getTime();
  if (noticeMs < args.policy.cancellationNoticeHours * MS_PER_HOUR) {
    return { kind: 'late', countsAsGiven: args.policy.lateCancelCountsAsGiven };
  }
  // The caller ignores `refundsPackCredit` for monthly and per-lesson contracts.
  return {
    kind: 'on_time',
    grantsMakeup: args.makeupsGrantedThisMonth < args.policy.makeupsPerMonth,
    refundsPackCredit: true,
  };
}

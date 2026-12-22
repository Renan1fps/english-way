export type RateRule = {
  /** Alerts when failed/total goes over this fraction. */
  threshold: number;
  /** Fewer events than this say nothing about a rate. */
  minTotal: number;
};

export type Counts = { total: number; failed: number };

export const WEBHOOK_FAILURE_RULE: RateRule = { threshold: 0.05, minTotal: 1 };
export const SERVER_ERROR_RULE: RateRule = { threshold: 0.02, minTotal: 50 };

export function exceedsRate({ total, failed }: Counts, { threshold, minTotal }: RateRule): boolean {
  return total >= minTotal && failed / total > threshold;
}

/** Null when there is nothing to divide by, which is different from zero. */
export function ratio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

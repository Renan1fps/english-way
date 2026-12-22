const MS_PER_DAY = 24 * 60 * 60 * 1000;

// A started day counts as a whole one; zero means the trial is over.
export function trialDaysLeft(trialEndsAt: string, now: Date): number {
  const remaining = new Date(trialEndsAt).getTime() - now.getTime();
  return Math.max(0, Math.ceil(remaining / MS_PER_DAY));
}

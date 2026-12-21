import { CronExpressionParser } from 'cron-parser';

// prev() is exclusive, so look from just after the creation instant.
const PREV_OFFSET_MS = 1000;

type Schedule = { cron: string; tz: string };

/**
 * The latest occurrence at or before the job was created: the moment it was meant to run. pg-boss
 * does not store it on the job, but a retry keeps the creation instant, so this stays the same.
 */
export function scheduledFor({ cron, tz }: Schedule, createdAt: Date): string {
  const currentDate = new Date(createdAt.getTime() + PREV_OFFSET_MS);
  return CronExpressionParser.parse(cron, { tz, currentDate }).prev().toDate().toISOString();
}

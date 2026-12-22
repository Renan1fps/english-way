import { normalizeContent } from './log-item';
import { newestFirst } from './vocabulary';
import type { DatedItem } from './vocabulary';

const TOP_ERRORS = 5;

export type ErrorItem = DatedItem & { correction: string | null };

export type RecurringError = { content: string; correction: string | null; count: number };

/**
 * The most frequent errors, each worded as in its latest occurrence. Ties go to the most recent.
 */
export function topErrors(items: ErrorItem[], limit = TOP_ERRORS): RecurringError[] {
  const errors = new Map<string, RecurringError>();
  for (const { content, correction } of [...items].sort(newestFirst)) {
    const key = normalizeContent(content);
    const error = errors.get(key) ?? { content, correction, count: 0 };
    errors.set(key, {
      ...error,
      correction: error.correction ?? correction,
      count: error.count + 1,
    });
  }
  // The sort is stable and the map is newest first.
  return [...errors.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

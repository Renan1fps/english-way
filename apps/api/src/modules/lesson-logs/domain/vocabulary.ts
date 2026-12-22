import { DateTime } from 'luxon';
import { normalizeContent } from './log-item';

export type DatedItem = { id: string; content: string; lessonStartsAt: Date };

export function newestFirst(a: DatedItem, b: DatedItem): number {
  return b.lessonStartsAt.getTime() - a.lessonStartsAt.getTime() || b.id.localeCompare(a.id);
}

/** One item per normalized content, the one of the latest lesson. Newest first. */
export function dedupeVocabulary<T extends DatedItem>(items: T[]): T[] {
  const latest = new Map<string, T>();
  for (const item of [...items].sort(newestFirst)) {
    const key = normalizeContent(item.content);
    if (!latest.has(key)) latest.set(key, item);
  }
  return [...latest.values()];
}

/** How many items each month (`YYYY-MM` in the timezone) has, oldest month first. */
export function countByMonth(
  items: DatedItem[],
  timezone: string,
): { month: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { lessonStartsAt } of items) {
    const month = DateTime.fromJSDate(lessonStartsAt, { zone: timezone }).toFormat('yyyy-MM');
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts]
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

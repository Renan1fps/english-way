import type { LogItemKind } from './log-item';

export type LogContent = {
  topic: string | null;
  homework: string | null;
  homeworkShared: boolean;
  notesShared: string | null;
};

export type ItemContent = {
  kind: LogItemKind;
  content: string;
  correction: string | null;
  shared: boolean;
};

export type SharedLog = {
  topic: string | null;
  homework: string | null;
  notesShared: string | null;
  items: Omit<ItemContent, 'shared'>[];
};

/**
 * All that a student may see of a log. Fields are picked one by one, so that what is private, or
 * added later, stays out.
 */
export function toSharedLog(log: LogContent, items: ItemContent[]): SharedLog {
  const { topic, homework, homeworkShared, notesShared } = log;
  return {
    topic,
    homework: homeworkShared ? homework : null,
    notesShared,
    items: items
      .filter((item) => item.shared)
      .map(({ kind, content, correction }) => ({ kind, content, correction })),
  };
}

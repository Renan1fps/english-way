// The lesson log as it is typed: its draft in this browser, and the body sent to the API.
import type { components } from '@/lib/api/schema';
import { withStorage } from '@/lib/local-data';

export type LessonLog = components['schemas']['LessonLogDto'];
type SaveLessonLog = components['schemas']['SaveLessonLogDto'];

export type ItemKind = 'vocabulary' | 'error';

export type DraftItem = {
  key: string;
  // The API also has 'topic' items: the screen does not edit them, and sends them back as they are.
  kind: ItemKind | 'topic';
  content: string;
  correction: string;
  shared: boolean;
};

/** What is in the two entry rows and was not added as an item yet. */
export type Entry = { content: string; correction: string };

export type LogDraft = {
  topic: string;
  homework: string;
  homeworkShared: boolean;
  notesShared: string;
  notesPrivate: string;
  items: DraftItem[];
  entries: Record<ItemKind, Entry>;
};

export const EMPTY_ENTRY: Entry = { content: '', correction: '' };
export const MAX_ITEMS = 100;
const DRAFT_PREFIX = 'th:log-draft:';
const METRICS_KEY = 'th:log-metrics';
const MAX_METRICS = 100;

export function newItem(kind: ItemKind, entry: Entry): DraftItem {
  return {
    key: crypto.randomUUID(),
    kind,
    content: entry.content.trim(),
    correction: entry.correction.trim(),
    shared: true,
  };
}

export function toDraft(log: LessonLog | null): LogDraft {
  return {
    topic: log?.topic ?? '',
    homework: log?.homework ?? '',
    homeworkShared: log?.homeworkShared ?? true,
    notesShared: log?.notesShared ?? '',
    notesPrivate: log?.notesPrivate ?? '',
    items:
      log?.items.map(({ id, kind, content, correction, shared }) => ({
        key: id,
        kind,
        content,
        correction: correction ?? '',
        shared,
      })) ?? [],
    entries: { vocabulary: EMPTY_ENTRY, error: EMPTY_ENTRY },
  };
}

// Text left in an entry row when saving is kept, not thrown away.
function withEntries({ items, entries }: LogDraft): DraftItem[] {
  const pending = (['vocabulary', 'error'] as const)
    .filter((kind) => entries[kind].content.trim())
    .map((kind) => newItem(kind, entries[kind]));
  return [...items, ...pending].slice(0, MAX_ITEMS);
}

export function toBody(draft: LogDraft): SaveLessonLog {
  return {
    topic: draft.topic.trim() || null,
    homework: draft.homework.trim() || null,
    homeworkShared: draft.homeworkShared,
    notesShared: draft.notesShared.trim() || null,
    notesPrivate: draft.notesPrivate.trim() || null,
    items: withEntries(draft).map(({ kind, content, correction, shared }) => ({
      ...{ kind, content, shared },
      correction: correction || null,
    })),
  };
}

/** A draft and the saved log it was typed over: `savedAt` is null when there was none. */
export type StoredDraft = { savedAt: string | null; draft: LogDraft };

export function readDraft(lessonId: string): StoredDraft | null {
  return withStorage((storage) => {
    const text = storage.getItem(DRAFT_PREFIX + lessonId);
    if (!text) return null;
    const stored = JSON.parse(text) as StoredDraft | LogDraft;
    // A draft from before versions were kept is only current when nothing was saved.
    return 'draft' in stored ? stored : { savedAt: null, draft: stored };
  });
}

export function writeDraft(lessonId: string, stored: StoredDraft): void {
  withStorage((storage) => storage.setItem(DRAFT_PREFIX + lessonId, JSON.stringify(stored)));
}

export function clearDraft(lessonId: string): void {
  withStorage((storage) => storage.removeItem(DRAFT_PREFIX + lessonId));
}

// Product metric "time to log a lesson": kept in this browser until there is somewhere to send it.
export function recordSaveTime(lessonId: string, milliseconds: number): void {
  withStorage((storage) => {
    const saved = JSON.parse(storage.getItem(METRICS_KEY) ?? '[]') as unknown[];
    const next = [...saved, { lessonId, milliseconds }].slice(-MAX_METRICS);
    storage.setItem(METRICS_KEY, JSON.stringify(next));
  });
}

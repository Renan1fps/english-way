export const LOG_ITEM_KINDS = ['vocabulary', 'error', 'topic'] as const;

export type LogItemKind = (typeof LOG_ITEM_KINDS)[number];

/** What makes two items the same word or mistake: case and spacing do not count. */
export function normalizeContent(content: string): string {
  return content.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

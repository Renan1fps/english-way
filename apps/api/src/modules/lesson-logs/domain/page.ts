/** Where an item stands in a list ordered by instant, then id. */
export type Position = { at: Date; id: string };

export type PageRequest<T> = {
  cursor: Position | null;
  limit: number;
  order: 'asc' | 'desc';
  positionOf: (item: T) => Position;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

const compare = (a: Position, b: Position) =>
  a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id);

export function encodeCursor({ at, id }: Position): string {
  return Buffer.from(`${at.toISOString()}|${id}`).toString('base64url');
}

/** Null when the text is not a cursor. */
export function decodeCursor(cursor: string): Position | null {
  const [instant = '', id = ''] = Buffer.from(cursor, 'base64url').toString().split('|');
  const at = new Date(instant);
  return id && !Number.isNaN(at.getTime()) ? { at, id } : null;
}

/** The items that come after the cursor. Items already in `order`. */
export function paginate<T>(items: T[], { cursor, limit, order, positionOf }: PageRequest<T>) {
  const direction = order === 'asc' ? 1 : -1;
  const rest = cursor
    ? items.filter((item) => compare(positionOf(item), cursor) * direction > 0)
    : items;
  const page = rest.slice(0, limit);
  const last = page.at(-1);
  const nextCursor = last && rest.length > limit ? encodeCursor(positionOf(last)) : null;
  return { items: page, nextCursor };
}

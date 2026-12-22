import { decodeCursor } from './domain/page';
import type { Position } from './domain/page';
import { lessonLogErrors } from './lesson-log.errors';

export function readCursor(cursor: string | undefined): Position | null {
  if (cursor === undefined) return null;
  const position = decodeCursor(cursor);
  if (!position) throw lessonLogErrors.invalidCursor();
  return position;
}

import { sanitizeFilename } from './file-rules';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const UPLOAD_PATH = new RegExp(`^${UUID}/[A-Za-z0-9._-]+$`);

export type StorageKeyParts = { teacherId: string; uploadId: string; filename: string };

/** Everything a teacher uploaded lives under this. */
export function teacherFilesPrefix(teacherId: string): string {
  return `teachers/${teacherId}/`;
}

function teacherPrefix(teacherId: string): string {
  return `${teacherFilesPrefix(teacherId)}materials/`;
}

export function buildStorageKey({ teacherId, uploadId, filename }: StorageKeyParts): string {
  return `${teacherPrefix(teacherId)}${uploadId}/${sanitizeFilename(filename)}`;
}

/** Whether the key has exactly the shape `buildStorageKey` gives this teacher. */
export function isTeacherKey(key: string, teacherId: string): boolean {
  const prefix = teacherPrefix(teacherId);
  return key.startsWith(prefix) && UPLOAD_PATH.test(key.slice(prefix.length));
}

export function filenameOf(key: string): string {
  return key.slice(key.lastIndexOf('/') + 1);
}

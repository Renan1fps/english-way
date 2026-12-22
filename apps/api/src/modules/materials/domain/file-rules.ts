export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

const MAX_FILENAME_LENGTH = 100;
const MAX_EXTENSION_LENGTH = 10;
const FALLBACK_FILENAME = 'file';

const OFFICE = 'application/vnd.openxmlformats-officedocument';

// Allowed types, each with the extensions a file of that type may have.
const EXTENSIONS_BY_MIME = new Map<string, readonly string[]>([
  ['application/pdf', ['pdf']],
  ['image/png', ['png']],
  ['image/jpeg', ['jpg', 'jpeg']],
  ['image/webp', ['webp']],
  ['image/gif', ['gif']],
  ['audio/mpeg', ['mp3', 'mpeg']],
  ['audio/mp4', ['m4a', 'mp4']],
  ['audio/ogg', ['ogg', 'oga', 'opus']],
  ['audio/wav', ['wav']],
  ['audio/webm', ['webm', 'weba']],
  [`${OFFICE}.wordprocessingml.document`, ['docx']],
  [`${OFFICE}.presentationml.presentation`, ['pptx']],
]);

export type FileDescription = { filename: string; mime: string };

/** The type must be allowed and the extension must agree with it, so `x.exe` is never accepted. */
export function isAllowedFile({ filename, mime }: FileDescription): boolean {
  const extension = filename.slice(filename.lastIndexOf('.') + 1).toLowerCase();
  return EXTENSIONS_BY_MIME.get(mime)?.includes(extension) ?? false;
}

/** ASCII only, without a path, safe in an object key and in a Content-Disposition header. */
export function sanitizeFilename(filename: string): string {
  const base = filename.split(/[\\/]/).at(-1) ?? '';
  const safe = base
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[.-]+|-+$/g, '');
  return shorten(safe) || FALLBACK_FILENAME;
}

// Cuts the name and keeps the extension.
function shorten(filename: string): string {
  if (filename.length <= MAX_FILENAME_LENGTH) return filename;
  const dot = filename.lastIndexOf('.');
  const hasExtension = dot >= 0 && filename.length - dot <= MAX_EXTENSION_LENGTH;
  const extension = hasExtension ? filename.slice(dot) : '';
  return filename.slice(0, MAX_FILENAME_LENGTH - extension.length) + extension;
}

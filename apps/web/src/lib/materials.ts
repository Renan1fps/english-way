// Mirrors apps/api/src/modules/materials/domain/file-rules.ts; the API has the last word.
import type { components } from '@/lib/api/schema';

export type Material = components['schemas']['MaterialDto'];

export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

const OFFICE = 'application/vnd.openxmlformats-officedocument';

const EXTENSIONS_BY_MIME: Record<string, readonly string[]> = {
  'application/pdf': ['pdf'],
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
  'audio/mpeg': ['mp3', 'mpeg'],
  'audio/mp4': ['m4a', 'mp4'],
  'audio/ogg': ['ogg', 'oga', 'opus'],
  'audio/wav': ['wav'],
  'audio/webm': ['webm', 'weba'],
  [`${OFFICE}.wordprocessingml.document`]: ['docx'],
  [`${OFFICE}.presentationml.presentation`]: ['pptx'],
};

export const ACCEPTED_EXTENSIONS = Object.values(EXTENSIONS_BY_MIME)
  .flat()
  .map((extension) => `.${extension}`)
  .join(',');

type FileFacts = Pick<File, 'name' | 'type' | 'size'>;

/** The type to declare for the file, or null when it is not an accepted one. */
export function mimeOf({ name, type }: FileFacts): string | null {
  const extension = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  if (EXTENSIONS_BY_MIME[type]?.includes(extension)) return type;
  const canonical = Object.keys(EXTENSIONS_BY_MIME).find((mime) =>
    EXTENSIONS_BY_MIME[mime]!.includes(extension),
  );
  // Browsers name no type for some files, and name audio in more than one way.
  const isSameFamily = !type || (type.startsWith('audio/') && canonical?.startsWith('audio/'));
  return canonical && isSameFamily ? canonical : null;
}

/** What is wrong with the file, or null when it can be sent. */
export function fileProblem(file: FileFacts): string | null {
  if (!mimeOf(file)) {
    return 'Este tipo de arquivo não é aceito. Envie PDF, imagem, áudio, DOCX ou PPTX.';
  }
  if (file.size === 0) return 'O arquivo está vazio.';
  if (file.size > MAX_FILE_SIZE_BYTES) return 'O arquivo passa de 20 MB. Envie um menor.';
  return null;
}

const BYTES_PER_KB = 1024;
const sizeFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function formatSize(bytes: number): string {
  const kilobytes = bytes / BYTES_PER_KB;
  if (kilobytes < BYTES_PER_KB)
    return `${sizeFormat.format(Math.max(1, Math.round(kilobytes)))} KB`;
  return `${sizeFormat.format(kilobytes / BYTES_PER_KB)} MB`;
}

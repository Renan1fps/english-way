import type { TransformFnParams } from 'class-transformer';

export const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** For optional fields: a form sends an emptied input as "", which means "clear it". */
export const trimToNull = (params: TransformFnParams): unknown => trim(params) || null;

/**
 * Applies a normalizer that returns null for invalid input. The invalid value is kept, so that the
 * validator rejects it instead of the field being silently cleared.
 */
export function normalizeWith(normalize: (value: string) => string | null) {
  return (params: TransformFnParams): unknown => {
    const value = trimToNull(params);
    return typeof value === 'string' ? (normalize(value) ?? value) : value;
  };
}

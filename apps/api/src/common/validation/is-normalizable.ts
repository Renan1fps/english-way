import { ValidateBy } from 'class-validator';
import type { ValidationOptions } from 'class-validator';

/** Accepts the strings that the normalizer understands. */
export function IsNormalizable(
  normalize: (value: string) => string | null,
  options: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isNormalizable',
      validator: { validate: (value) => typeof value === 'string' && normalize(value) !== null },
    },
    options,
  );
}

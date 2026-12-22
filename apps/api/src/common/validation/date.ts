import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches, ValidateIf } from 'class-validator';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Skips validation only when the field was not sent; an explicit null is still checked. */
export const IfSent = () => ValidateIf((_dto, value) => value !== undefined);

// Without an offset an instant would be read in the server's timezone.
const WITH_OFFSET = /T.*(Z|[+-]\d{2}:?\d{2})$/;

export const IsInstant = () =>
  applyDecorators(
    IsISO8601({ strict: true }),
    Matches(WITH_OFFSET, { message: '$property must be a date-time with an offset' }),
  );

export const IsCalendarDate = () =>
  applyDecorators(
    Matches(CALENDAR_DATE, { message: '$property must be a YYYY-MM-DD date' }),
    IsISO8601({ strict: true }),
  );

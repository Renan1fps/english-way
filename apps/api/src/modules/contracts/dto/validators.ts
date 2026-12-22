import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsISO8601,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { MAX_SLOTS, SlotDto } from './slot.dto';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_INT = 2_147_483_647;

/** Skips validation only when the field was not sent; an explicit null is still checked. */
export const IfSent = () => ValidateIf((_dto, value) => value !== undefined);

export const IsCalendarDate = () =>
  applyDecorators(
    Matches(CALENDAR_DATE, { message: '$property must be a YYYY-MM-DD date' }),
    IsISO8601({ strict: true }),
  );

export const IsCents = () => applyDecorators(IsInt(), Min(0), Max(MAX_INT));

export const IsSlots = () =>
  applyDecorators(
    IsArray(),
    ArrayMaxSize(MAX_SLOTS),
    ValidateNested({ each: true }),
    Type(() => SlotDto),
  );

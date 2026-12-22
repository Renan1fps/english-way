import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, Max, Min, ValidateNested } from 'class-validator';
import { MAX_SLOTS, SlotDto } from './slot.dto';

export { IfSent, IsCalendarDate } from '../../../common/validation';

const MAX_INT = 2_147_483_647;

export const IsCents = () => applyDecorators(IsInt(), Min(0), Max(MAX_INT));

export const IsSlots = () =>
  applyDecorators(
    IsArray(),
    ArrayMaxSize(MAX_SLOTS),
    ValidateNested({ each: true }),
    Type(() => SlotDto),
  );

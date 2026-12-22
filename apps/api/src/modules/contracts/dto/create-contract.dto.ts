import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { IsWebUrl } from '../../../common/validation';
import { COLLECTION_MODES, CONTRACT_TYPES } from '../domain/contract-terms';
import type { CollectionMode, ContractType } from '../domain/contract-terms';
import { SlotDto } from './slot.dto';
import { IfSent, IsCalendarDate, IsCents, IsSlots } from './validators';

export const MAX_LESSONS_PER_PACK = 500;
export const MAX_BILLING_DAY = 28;

export class CreateContractDto {
  @ApiProperty({ enum: CONTRACT_TYPES })
  @IsIn(CONTRACT_TYPES)
  type!: ContractType;

  @ApiProperty({ minimum: 0, description: 'BRL cents: per lesson, per pack or per month' })
  @IsCents()
  priceCents!: number;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Required for pack' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_LESSONS_PER_PACK)
  lessonsPerPack?: number | null;

  @ApiPropertyOptional({ type: [SlotDto], nullable: true, description: 'Required for monthly' })
  @IsOptional()
  @IsSlots()
  slots?: SlotDto[] | null;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Required for monthly' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_BILLING_DAY)
  billingDay?: number | null;

  @ApiPropertyOptional({ enum: COLLECTION_MODES, default: 'offline' })
  @IfSent()
  @IsIn(COLLECTION_MODES)
  collectionMode?: CollectionMode;

  @ApiProperty({ format: 'date' })
  @IsCalendarDate()
  startsOn!: string;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @IsOptional()
  @IsCalendarDate()
  endsOn?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Used by new lessons' })
  @IsOptional()
  @IsWebUrl()
  defaultMeetingUrl?: string | null;
}

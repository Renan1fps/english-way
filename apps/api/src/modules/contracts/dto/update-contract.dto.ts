import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { IsWebUrl } from '../../../common/validation';
import { COLLECTION_MODES, CONTRACT_STATUSES } from '../domain/contract-terms';
import type { CollectionMode, ContractStatus } from '../domain/contract-terms';
import { MAX_BILLING_DAY } from './create-contract.dto';
import { SlotDto } from './slot.dto';
import { IfSent, IsCalendarDate, IsCents, IsSlots } from './validators';

export class UpdateContractDto {
  @ApiPropertyOptional({ minimum: 0, description: 'Applies to future charges only' })
  @IfSent()
  @IsCents()
  priceCents?: number;

  @ApiPropertyOptional({ type: [SlotDto], nullable: true })
  @IsOptional()
  @IsSlots()
  slots?: SlotDto[] | null;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_BILLING_DAY })
  @IfSent()
  @IsInt()
  @Min(1)
  @Max(MAX_BILLING_DAY)
  billingDay?: number;

  @ApiPropertyOptional({ enum: COLLECTION_MODES })
  @IfSent()
  @IsIn(COLLECTION_MODES)
  collectionMode?: CollectionMode;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @IsOptional()
  @IsCalendarDate()
  endsOn?: string | null;

  @ApiPropertyOptional({
    enum: CONTRACT_STATUSES,
    description: 'ended and canceled are final, and set endsOn to today unless one is sent',
  })
  @IfSent()
  @IsIn(CONTRACT_STATUSES)
  status?: ContractStatus;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Used by new lessons' })
  @IsOptional()
  @IsWebUrl()
  defaultMeetingUrl?: string | null;
}

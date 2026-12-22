import { ApiProperty } from '@nestjs/swagger';
import { CREDIT_REASONS } from '../domain/credits';
import type { CreditReason } from '../domain/credits';

export class CreditEntryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  contractId!: string;

  @ApiProperty()
  delta!: number;

  @ApiProperty({ enum: CREDIT_REASONS })
  reason!: CreditReason;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  lessonId!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expiresAt!: Date | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  sourceEntryId!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class CreditsDto {
  @ApiProperty({ description: 'Credits still usable now' })
  balance!: number;

  @ApiProperty({ type: [CreditEntryDto], description: 'Newest first' })
  entries!: CreditEntryDto[];
}

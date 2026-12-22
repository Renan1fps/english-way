import { ApiProperty } from '@nestjs/swagger';
import { COLLECTION_MODES, CONTRACT_STATUSES, CONTRACT_TYPES } from '../domain/contract-terms';
import type { CollectionMode, ContractStatus, ContractType } from '../domain/contract-terms';
import { SlotDto } from './slot.dto';

export class ContractPauseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date' })
  fromDate!: string;

  @ApiProperty({ format: 'date' })
  untilDate!: string;
}

export class ContractDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ enum: CONTRACT_TYPES })
  type!: ContractType;

  @ApiProperty()
  priceCents!: number;

  @ApiProperty({ type: Number, nullable: true })
  lessonsPerPack!: number | null;

  @ApiProperty({ type: [SlotDto], nullable: true })
  slots!: SlotDto[] | null;

  @ApiProperty({ type: Number, nullable: true })
  billingDay!: number | null;

  @ApiProperty({ enum: COLLECTION_MODES })
  collectionMode!: CollectionMode;

  @ApiProperty({ format: 'date' })
  startsOn!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  endsOn!: string | null;

  @ApiProperty({ enum: CONTRACT_STATUSES })
  status!: ContractStatus;

  @ApiProperty({ type: String, nullable: true })
  defaultMeetingUrl!: string | null;

  @ApiProperty({ type: [ContractPauseDto], description: 'Oldest first' })
  pauses!: ContractPauseDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

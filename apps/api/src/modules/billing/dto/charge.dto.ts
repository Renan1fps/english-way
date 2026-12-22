import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IfSent, IsCalendarDate, trim } from '../../../common/validation';
import { CreditEntryDto } from '../../contracts';
import type { CollectionMode } from '../../contracts';
import { CHARGE_STATUSES } from '../domain/charge-status';
import type { BillingStanding, ChargeStatus } from '../domain/charge-status';
import { CHARGE_KINDS, GATEWAY_ERRORS, PAID_VIA } from '../entities/charge.entity';
import type { ChargeKind, GatewayError, PaidVia } from '../entities/charge.entity';

const COLLECTION_MODES: CollectionMode[] = ['platform', 'offline'];
const STANDINGS: BillingStanding[] = ['em_dia', 'pendente', 'atrasado'];
const MAX_AMOUNT_CENTS = 100_000_000;
const MAX_DESCRIPTION_LENGTH = 200;
// Without an offset an instant would be read in the server's timezone.
const WITH_OFFSET = /T.*(Z|[+-]\d{2}:?\d{2})$/;

export class ListChargesDto {
  @ApiPropertyOptional({ enum: CHARGE_STATUSES })
  @IfSent()
  @IsIn(CHARGE_STATUSES)
  status?: ChargeStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IfSent()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ format: 'date', description: 'Earliest due date' })
  @IfSent()
  @IsCalendarDate()
  from?: string;

  @ApiPropertyOptional({ format: 'date', description: 'Latest due date, included' })
  @IfSent()
  @IsCalendarDate()
  to?: string;
}

export class CreateChargeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ minimum: 1, maximum: MAX_AMOUNT_CENTS, description: 'BRL cents' })
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT_CENTS)
  amountCents!: number;

  @ApiProperty({ format: 'date' })
  @IsCalendarDate()
  dueOn!: string;

  @ApiProperty({ maxLength: MAX_DESCRIPTION_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_DESCRIPTION_LENGTH)
  description!: string;

  @ApiPropertyOptional({ enum: COLLECTION_MODES, default: 'offline' })
  @IfSent()
  @IsIn(COLLECTION_MODES)
  collectionMode?: CollectionMode;
}

export class MarkPaidDto {
  @ApiPropertyOptional({ format: 'date-time', description: 'Defaults to now' })
  @IfSent()
  @IsISO8601({ strict: true })
  @Matches(WITH_OFFSET, { message: 'paidAt must be a date-time with an offset' })
  paidAt?: string;
}

export class PurchasePackDto {
  @ApiProperty({ format: 'date' })
  @IsCalendarDate()
  purchasedOn!: string;
}

export class StudentChargeDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'BRL cents' })
  amountCents!: number;

  @ApiProperty({ format: 'date' })
  dueOn!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  periodStart!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  periodEnd!: string | null;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: CHARGE_STATUSES })
  status!: ChargeStatus;

  @ApiProperty({ enum: CHARGE_KINDS })
  kind!: ChargeKind;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paidAt!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  paymentUrl!: string | null;

  @ApiProperty({ type: String, nullable: true })
  pixCopyPaste!: string | null;
}

export class ChargeDto extends StudentChargeDto {
  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty()
  studentName!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  contractId!: string | null;

  @ApiProperty({ enum: COLLECTION_MODES })
  collectionMode!: CollectionMode;

  @ApiProperty({ type: String, enum: PAID_VIA, nullable: true })
  paidVia!: PaidVia | null;

  @ApiProperty({
    type: String,
    enum: GATEWAY_ERRORS,
    nullable: true,
    description: 'Why there is no payment link for a platform charge',
  })
  gatewayError!: GatewayError | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class ChargeTotalsDto {
  @ApiProperty()
  pendingCents!: number;

  @ApiProperty()
  overdueCents!: number;

  @ApiProperty({ description: "Paid in the current month, in the teacher's timezone" })
  paidThisMonthCents!: number;
}

export class ChargeListDto {
  @ApiProperty({ type: [ChargeDto], description: 'Latest due date first' })
  charges!: ChargeDto[];

  @ApiProperty({ type: ChargeTotalsDto, description: 'Narrowed by studentId only' })
  totals!: ChargeTotalsDto;
}

export class StudentBillingDto {
  @ApiProperty({ enum: STANDINGS })
  status!: BillingStanding;

  @ApiProperty({ description: 'Pending and overdue, in BRL cents' })
  openCents!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastPaidAt!: Date | null;

  @ApiProperty({ type: [ChargeDto], description: 'The last 6, latest due date first' })
  charges!: ChargeDto[];
}

export class PackPurchaseDto {
  @ApiProperty({ type: ChargeDto, nullable: true, description: 'Null for a free pack' })
  charge!: ChargeDto | null;

  @ApiProperty({ type: CreditEntryDto })
  credits!: CreditEntryDto;
}

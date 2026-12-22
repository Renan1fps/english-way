import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, Max, Min, ValidateIf } from 'class-validator';

const MAX_NOTICE_HOURS = 168;
const MAX_MAKEUPS_PER_MONTH = 31;
const MAX_MAKEUP_EXPIRY_DAYS = 365;
const MAX_PACK_CREDIT_EXPIRY_DAYS = 730;

export class PolicyDto {
  @ApiProperty({ type: 'integer', minimum: 0, maximum: MAX_NOTICE_HOURS })
  @IsInt()
  @Min(0)
  @Max(MAX_NOTICE_HOURS)
  cancellationNoticeHours!: number;

  @ApiProperty()
  @IsBoolean()
  lateCancelCountsAsGiven!: boolean;

  @ApiProperty({ type: 'integer', minimum: 0, maximum: MAX_MAKEUPS_PER_MONTH })
  @IsInt()
  @Min(0)
  @Max(MAX_MAKEUPS_PER_MONTH)
  makeupsPerMonth!: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: MAX_MAKEUP_EXPIRY_DAYS })
  @IsInt()
  @Min(1)
  @Max(MAX_MAKEUP_EXPIRY_DAYS)
  makeupExpiryDays!: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    minimum: 1,
    maximum: MAX_PACK_CREDIT_EXPIRY_DAYS,
    description: 'null: pack credits never expire',
  })
  @ValidateIf((_dto, value) => value !== null)
  @IsInt()
  @Min(1)
  @Max(MAX_PACK_CREDIT_EXPIRY_DAYS)
  packCreditExpiryDays!: number | null;
}

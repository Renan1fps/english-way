import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { normalizePhone } from '../../../common/phone';
import { IsNormalizable, normalizeWith, trim } from '../../../common/validation';
import { IsTimeZone } from './is-time-zone';

const DISPLAY_NAME_MAX_LENGTH = 120;

const isSent = (_dto: object, value: unknown) => value !== undefined;

export class UpdateTeacherProfileDto {
  @ApiPropertyOptional({ maxLength: DISPLAY_NAME_MAX_LENGTH })
  @ValidateIf(isSent)
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(DISPLAY_NAME_MAX_LENGTH)
  displayName?: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '(11) 98765-4321' })
  @IsOptional()
  @Transform(normalizeWith(normalizePhone))
  @IsNormalizable(normalizePhone, { message: 'phone must be a valid phone number' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'America/Sao_Paulo', description: 'IANA time zone' })
  @ValidateIf(isSent)
  @IsTimeZone()
  timezone?: string;
}

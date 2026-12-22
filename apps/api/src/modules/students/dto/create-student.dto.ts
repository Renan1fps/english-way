import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { normalizePhone } from '../../../common/phone';
import { IsNormalizable, normalizeWith, trim, trimToNull } from '../../../common/validation';
import { normalizeCpf } from '../domain/cpf';
import { GOALS_MAX_LENGTH, NAME_MAX_LENGTH } from '../domain/student-limits';
import { CEFR_LEVELS, STUDENT_STATUSES } from '../entities/student.entity';
import type { CefrLevel, StudentStatus } from '../entities/student.entity';

export class CreateStudentDto {
  @ApiProperty({ maxLength: NAME_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({ type: String, format: 'email', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsEmail()
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '(11) 98765-4321' })
  @IsOptional()
  @Transform(normalizeWith(normalizePhone))
  @IsNormalizable(normalizePhone, { message: 'phone must be a valid phone number' })
  phone?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'CPF. Returned masked.' })
  @IsOptional()
  @Transform(normalizeWith(normalizeCpf))
  @IsNormalizable(normalizeCpf, { message: 'taxId must be a valid CPF' })
  taxId?: string | null;

  @ApiPropertyOptional({ enum: CEFR_LEVELS, nullable: true })
  @IsOptional()
  @IsIn(CEFR_LEVELS)
  cefrLevel?: CefrLevel | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: GOALS_MAX_LENGTH })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(GOALS_MAX_LENGTH)
  goals?: string | null;

  @ApiPropertyOptional({ enum: STUDENT_STATUSES, default: 'active' })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(STUDENT_STATUSES)
  status?: StudentStatus;
}

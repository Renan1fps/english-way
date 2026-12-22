import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsISO8601, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { trimToNull } from '../../../common/validation';
import { CEFR_LEVELS } from '../entities/student.entity';
import type { CefrLevel } from '../entities/student.entity';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const NOTE_MAX_LENGTH = 1000;

export class CreateLevelDto {
  @ApiProperty({ enum: CEFR_LEVELS })
  @IsIn(CEFR_LEVELS)
  cefrLevel!: CefrLevel;

  @ApiProperty({ format: 'date', example: '2027-01-15' })
  @Matches(CALENDAR_DATE, { message: 'assessedOn must be a YYYY-MM-DD date' })
  @IsISO8601({ strict: true })
  assessedOn!: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: NOTE_MAX_LENGTH })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(NOTE_MAX_LENGTH)
  note?: string | null;
}

export class LevelDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: CEFR_LEVELS })
  cefrLevel!: CefrLevel;

  @ApiProperty({ format: 'date' })
  assessedOn!: string;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;
}

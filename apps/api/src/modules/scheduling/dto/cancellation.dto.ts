import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { trimToNull } from '../../../common/validation';
import { LessonDto } from './lesson.dto';

const MAX_REASON_LENGTH = 500;

export class CancelLessonDto {
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: MAX_REASON_LENGTH })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_REASON_LENGTH)
  reason?: string | null;
}

export class CancellationOutcomeDto {
  @ApiProperty({ enum: ['on_time', 'late'] })
  kind!: 'on_time' | 'late';

  @ApiProperty()
  countsAsGiven!: boolean;

  @ApiProperty()
  makeupGranted!: boolean;

  @ApiProperty({ description: 'The canceled lesson was a make-up and its credit is open again' })
  makeupReturned!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  makeupExpiresAt!: Date | null;

  @ApiProperty({ description: 'In Portuguese, ready to show' })
  message!: string;
}

export class CancellationDto {
  @ApiProperty({ type: LessonDto })
  lesson!: LessonDto;

  @ApiProperty({ type: CancellationOutcomeDto })
  outcome!: CancellationOutcomeDto;
}

export class AttendanceDto {
  @ApiProperty({ type: LessonDto })
  lesson!: LessonDto;

  @ApiProperty({ type: [String], enum: ['NO_CREDITS'] })
  warnings!: 'NO_CREDITS'[];
}

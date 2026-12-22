import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { IfSent, IsCalendarDate, IsInstant, IsWebUrl } from '../../../common/validation';
import { LESSON_STATUSES } from '../domain/lesson';
import type { LessonStatus } from '../domain/lesson';

const MAX_DURATION_MIN = 1440;
export class ListLessonsDto {
  @ApiProperty({ format: 'date', description: "First day, in the teacher's timezone" })
  @IsCalendarDate()
  from!: string;

  @ApiProperty({ format: 'date', description: 'Last day, included' })
  @IsCalendarDate()
  to!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IfSent()
  @IsUUID()
  studentId?: string;
}

export class CreateLessonDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ format: 'date-time' })
  @IsInstant()
  startsAt!: string;

  @ApiProperty({ minimum: 1, maximum: MAX_DURATION_MIN })
  @IsInt()
  @Min(1)
  @Max(MAX_DURATION_MIN)
  durationMin!: number;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  contractId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsWebUrl()
  meetingUrl?: string | null;
}

export class UpdateLessonDto {
  @ApiPropertyOptional({ format: 'date-time' })
  @IfSent()
  @IsInstant()
  startsAt?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_DURATION_MIN })
  @IfSent()
  @IsInt()
  @Min(1)
  @Max(MAX_DURATION_MIN)
  durationMin?: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsWebUrl()
  meetingUrl?: string | null;
}

export class LessonDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty()
  studentName!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  contractId!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  startsAt!: Date;

  @ApiProperty()
  durationMin!: number;

  @ApiProperty({ enum: LESSON_STATUSES })
  status!: LessonStatus;

  @ApiProperty()
  isMakeup!: boolean;

  @ApiProperty({ type: String, nullable: true })
  meetingUrl!: string | null;
}

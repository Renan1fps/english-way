import { ApiProperty } from '@nestjs/swagger';
import { LESSON_STATUSES } from '../../scheduling';
import type { LessonStatus } from '../../scheduling';
import { CEFR_LEVELS } from '../../students';
import type { CefrLevel } from '../../students';

export class LogDigestDto {
  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String, nullable: true })
  homework!: string | null;

  @ApiProperty()
  vocabularyCount!: number;

  @ApiProperty()
  errorCount!: number;
}

export class TimelineEntryDto {
  @ApiProperty({ format: 'uuid' })
  lessonId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  startsAt!: Date;

  @ApiProperty()
  durationMin!: number;

  @ApiProperty({ enum: LESSON_STATUSES })
  status!: LessonStatus;

  @ApiProperty()
  isMakeup!: boolean;

  @ApiProperty({ type: LogDigestDto, nullable: true })
  log!: LogDigestDto | null;
}

export class TimelineDto {
  @ApiProperty({ type: [TimelineEntryDto], description: 'Latest lesson first' })
  items!: TimelineEntryDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class ActiveContractDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['per_lesson', 'pack', 'monthly'] })
  type!: 'per_lesson' | 'pack' | 'monthly';

  @ApiProperty()
  priceCents!: number;

  @ApiProperty({ type: Number, nullable: true })
  lessonsPerPack!: number | null;

  @ApiProperty({ format: 'date' })
  startsOn!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  endsOn!: string | null;
}

export class RecurringErrorDto {
  @ApiProperty()
  content!: string;

  @ApiProperty({ type: String, nullable: true })
  correction!: string | null;

  @ApiProperty()
  count!: number;
}

export class StudentSummaryDto {
  @ApiProperty({ enum: CEFR_LEVELS, nullable: true })
  cefrLevel!: CefrLevel | null;

  @ApiProperty({ type: String, nullable: true })
  goals!: string | null;

  @ApiProperty({
    type: ActiveContractDto,
    nullable: true,
    description: 'The newest active contract',
  })
  activeContract!: ActiveContractDto | null;

  @ApiProperty({ type: Number, nullable: true })
  attendanceRate90d!: number | null;

  @ApiProperty()
  lessonsCompleted!: number;

  @ApiProperty({ description: 'Distinct words, shared or not' })
  vocabularyCount!: number;

  @ApiProperty({ type: [RecurringErrorDto], description: 'The 5 most frequent' })
  recurringErrors!: RecurringErrorDto[];

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastLessonAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  nextLessonAt!: Date | null;

  @ApiProperty({ description: 'Pack credits' })
  creditBalance!: number;
}

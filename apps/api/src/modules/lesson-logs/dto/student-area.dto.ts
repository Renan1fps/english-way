import { ApiProperty } from '@nestjs/swagger';
import { LESSON_STATUSES } from '../../scheduling';
import type { LessonStatus } from '../../scheduling';
import { LevelDto } from '../../students';
import { LOG_ITEM_KINDS } from '../domain/log-item';
import type { LogItemKind } from '../domain/log-item';

export class StudentLessonDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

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

export class StudentLessonsDto {
  @ApiProperty({
    type: [StudentLessonDto],
    description: 'Upcoming: soonest first. Past: latest first',
  })
  items!: StudentLessonDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class SharedLogItemDto {
  @ApiProperty({ enum: LOG_ITEM_KINDS })
  kind!: LogItemKind;

  @ApiProperty()
  content!: string;

  @ApiProperty({ type: String, nullable: true })
  correction!: string | null;
}

export class SharedLogDto {
  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String, nullable: true })
  homework!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notesShared!: string | null;

  @ApiProperty({ type: [SharedLogItemDto] })
  items!: SharedLogItemDto[];
}

export class StudentLessonDetailDto extends StudentLessonDto {
  @ApiProperty({ type: SharedLogDto, nullable: true })
  log!: SharedLogDto | null;
}

export class VocabularyEntryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ type: String, nullable: true })
  correction!: string | null;

  @ApiProperty({ format: 'uuid' })
  lessonId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  lessonStartsAt!: Date;
}

export class VocabularyDto {
  @ApiProperty({ type: [VocabularyEntryDto], description: 'Latest lesson first' })
  items!: VocabularyEntryDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class HomeworkDto {
  @ApiProperty({ format: 'uuid' })
  lessonId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  lessonStartsAt!: Date;

  @ApiProperty()
  homework!: string;
}

export class MonthCountDto {
  @ApiProperty({ example: '2027-01' })
  month!: string;

  @ApiProperty()
  count!: number;
}

export class ProgressDto {
  @ApiProperty({ type: [LevelDto], description: 'Most recent assessment first' })
  levelHistory!: LevelDto[];

  @ApiProperty({ type: Number, nullable: true })
  attendanceRate!: number | null;

  @ApiProperty()
  lessonsCompleted!: number;

  @ApiProperty({ description: 'Distinct shared words' })
  vocabularyCount!: number;

  @ApiProperty({ type: [MonthCountDto], description: 'Months that have words, oldest first' })
  vocabularyByMonth!: MonthCountDto[];
}

export class LastLessonSummaryDto {
  @ApiProperty({ format: 'uuid' })
  lessonId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  startsAt!: Date;

  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String, nullable: true })
  homework!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notesShared!: string | null;
}

export class OverviewDto {
  @ApiProperty({ type: [StudentLessonDto], description: 'At most 3, soonest first' })
  nextLessons!: StudentLessonDto[];

  @ApiProperty()
  creditBalance!: number;

  @ApiProperty()
  openMakeups!: number;

  @ApiProperty()
  amountDueCents!: number;

  @ApiProperty({ type: LastLessonSummaryDto, nullable: true })
  lastLessonSummary!: LastLessonSummaryDto | null;
}

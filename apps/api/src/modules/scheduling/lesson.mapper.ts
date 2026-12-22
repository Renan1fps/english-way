import type { LessonDto } from './dto/lesson.dto';
import type { Lesson } from './entities/lesson.entity';

/** What other modules may know about a lesson. */
export type LessonSummary = Pick<
  Lesson,
  | 'id'
  | 'teacherId'
  | 'studentId'
  | 'contractId'
  | 'startsAt'
  | 'durationMin'
  | 'status'
  | 'isMakeup'
  | 'meetingUrl'
  | 'calendarEventId'
>;

export function toLessonSummary(lesson: Lesson): LessonSummary {
  const { id, teacherId, studentId, contractId, startsAt, durationMin } = lesson;
  const { status, isMakeup, meetingUrl, calendarEventId } = lesson;
  return {
    ...{ id, teacherId, studentId, contractId, startsAt, durationMin },
    ...{ status, isMakeup, meetingUrl, calendarEventId },
  };
}

export function toLessonDto(lesson: LessonSummary, studentName: string): LessonDto {
  const { id, studentId, contractId, startsAt, durationMin, status, isMakeup, meetingUrl } = lesson;
  return {
    ...{ id, studentId, studentName, contractId, startsAt, durationMin },
    ...{ status, isMakeup, meetingUrl },
  };
}

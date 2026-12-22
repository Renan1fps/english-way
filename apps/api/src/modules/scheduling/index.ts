export {
  countPausedDays,
  expandAvailability,
  expandSlots,
  intervalsOverlap,
  isDateInRanges,
} from './domain/recurrence';
export type {
  AvailabilityWindow,
  DateRange,
  ExpandSlotsArgs,
  Interval,
  Occurrence,
  Weekday,
  WeeklySlot,
} from './domain/recurrence';
export { LESSON_STATUSES } from './domain/lesson';
export type { LessonCanceler, LessonStatus } from './domain/lesson';
export { LessonHooks } from './lesson-events';
export type { LessonEvents } from './lesson-events';
export { LessonHistoryService } from './lesson-history.service';
export type { LessonRecord } from './lesson-history.service';
export type { LessonSummary } from './lesson.mapper';
export { LessonsService } from './lessons.service';
export { MakeupsService } from './makeups.service';
export type {
  AttendanceResult,
  AttendanceWarning,
  CompletedFilter,
  LessonChanges,
  LessonFilter,
  LessonPeriod,
  NewLesson,
} from './lessons.service';
export { SchedulingModule } from './scheduling.module';

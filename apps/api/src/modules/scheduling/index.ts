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
export type { LessonCanceler, LessonStatus } from './domain/lesson';
export { LessonHooks } from './lesson-events';
export type { LessonEvents } from './lesson-events';
export type { LessonSummary } from './lesson.mapper';
export { LessonsService } from './lessons.service';
export type {
  CompletedFilter,
  LessonChanges,
  LessonFilter,
  LessonPeriod,
  NewLesson,
} from './lessons.service';
export { SchedulingModule } from './scheduling.module';

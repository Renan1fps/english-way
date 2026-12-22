import { localDateIn } from './date-range';
import type { LessonStatus } from './lesson';
import { isDateInRanges } from './recurrence';
import type { DateRange, Occurrence } from './recurrence';

export type ContractLesson = {
  startsAt: Date;
  durationMin: number;
  status: LessonStatus;
  isMakeup: boolean;
  generatedFor: Date | null;
  editedAt: Date | null;
  meetingUrl: string | null;
};

export type ReconcileInput<T> = {
  lessons: T[];
  /** What the contract's slots call for from `now` on. */
  occurrences: Occurrence[];
  /** A pause that was just added. */
  newPause: DateRange | null;
  meetingUrl: string | null;
  timezone: string;
  now: Date;
};

export type ReconcilePlan<T> = {
  /** To delete, which frees their slot occurrences. */
  obsolete: T[];
  /** Moved into a new pause from a date outside it: canceled, so the old date stays taken. */
  toCancel: T[];
  outdatedLink: T[];
};

/**
 * What to do with a contract's future lessons. Only scheduled lessons that are not make-ups are
 * touched. A generated lesson the teacher never edited follows the slots; a new pause also takes
 * the lessons edited or added by hand inside it.
 */
export function planReconcile<T extends ContractLesson>(
  input: ReconcileInput<T>,
): ReconcilePlan<T> {
  const open = input.lessons.filter(
    (lesson) => lesson.status === 'scheduled' && !lesson.isMakeup && lesson.startsAt >= input.now,
  );
  const paused = open.filter((lesson) => isInPause(lesson.startsAt, input));
  const toCancel = paused.filter(
    ({ generatedFor }) => generatedFor !== null && !isInPause(generatedFor, input),
  );
  const stale = open.filter((lesson) => isUntouched(lesson) && !isCalledFor(lesson, input));
  const obsolete = open.filter(
    (lesson) => !toCancel.includes(lesson) && (paused.includes(lesson) || stale.includes(lesson)),
  );
  const outdatedLink = open.filter(
    (lesson) =>
      isUntouched(lesson) &&
      !obsolete.includes(lesson) &&
      input.meetingUrl !== null &&
      lesson.meetingUrl !== input.meetingUrl,
  );
  return { obsolete, toCancel, outdatedLink };
}

function isUntouched({ generatedFor, editedAt }: ContractLesson): boolean {
  return generatedFor !== null && editedAt === null;
}

function isCalledFor(lesson: ContractLesson, { occurrences }: ReconcileInput<unknown>): boolean {
  return occurrences.some(
    ({ startsAt, endsAt }) =>
      startsAt.getTime() === lesson.generatedFor?.getTime() &&
      endsAt.getTime() - startsAt.getTime() === lesson.durationMin * 60_000,
  );
}

function isInPause(instant: Date, { newPause, timezone }: ReconcileInput<unknown>): boolean {
  return newPause !== null && isDateInRanges(localDateIn(instant, timezone), [newPause]);
}

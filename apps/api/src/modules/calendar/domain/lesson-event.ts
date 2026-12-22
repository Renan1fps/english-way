const MINUTE_MS = 60_000;
const STUDENT_AREA_PATH = '/aluno';

export type EventLesson = { id: string; startsAt: Date; durationMin: number };

export type LessonEvent = {
  id: string;
  summary: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  withMeet: boolean;
};

/**
 * The event id of a lesson, so that creating it twice, or deleting a lesson that no longer exists,
 * reaches the same event. Google accepts only base32hex characters, which a bare UUID is.
 */
export function eventIdOf(lessonId: string): string {
  return lessonId.replaceAll('-', '').toLowerCase();
}

/** What goes to the teacher's calendar. Only what the student may also see: no notes. */
export function buildLessonEvent(input: {
  lesson: EventLesson;
  studentName: string;
  appUrl: string;
  withMeet: boolean;
}): LessonEvent {
  const { lesson, studentName, appUrl, withMeet } = input;
  return {
    id: eventIdOf(lesson.id),
    summary: `Aula — ${studentName}`,
    description: `Área do aluno: ${new URL(STUDENT_AREA_PATH, appUrl).toString()}`,
    startsAt: lesson.startsAt,
    endsAt: new Date(lesson.startsAt.getTime() + lesson.durationMin * MINUTE_MS),
    withMeet,
  };
}

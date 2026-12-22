export const LESSON_STATUSES = ['scheduled', 'completed', 'canceled', 'no_show'] as const;

export type LessonStatus = (typeof LESSON_STATUSES)[number];

export type LessonCanceler = 'student' | 'teacher';

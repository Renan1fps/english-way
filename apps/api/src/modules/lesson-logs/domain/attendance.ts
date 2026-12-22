export const ATTENDANCE_WINDOW_DAYS = 90;

export const ATTENDANCE_FORMULA =
  'completed / (completed + no_show + late cancellations by the student that count as given), ' +
  `over the lessons that started in the last ${ATTENDANCE_WINDOW_DAYS} days; ` +
  'on-time and teacher cancellations are left out; null when nothing counts';

export type AttendedLesson = {
  startsAt: Date;
  status: string;
  canceledBy: string | null;
  countsAsGiven: boolean;
};

function isMissed({ status, canceledBy, countsAsGiven }: AttendedLesson): boolean {
  if (status === 'no_show') return true;
  return status === 'canceled' && canceledBy === 'student' && countsAsGiven;
}

/**
 * The share, from 0 to 1, of the lessons that counted which the student attended:
 * completed / (completed + no_show + late cancellations by the student that count as given).
 * On-time and teacher cancellations are left out. Null when nothing counts.
 */
export function attendanceRate(lessons: AttendedLesson[]): number | null {
  const completed = lessons.filter((lesson) => lesson.status === 'completed').length;
  const total = completed + lessons.filter(isMissed).length;
  return total === 0 ? null : completed / total;
}

/** The lessons that started in the window that ends at `now`. */
export function inAttendanceWindow<T extends { startsAt: Date }>(lessons: T[], now: Date): T[] {
  const since = now.getTime() - ATTENDANCE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return lessons.filter(
    ({ startsAt }) => startsAt.getTime() >= since && startsAt.getTime() <= now.getTime(),
  );
}

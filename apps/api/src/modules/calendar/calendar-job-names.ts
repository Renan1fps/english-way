export const SYNC_JOB = 'calendar.sync';
export const FULL_SYNC_JOB = 'calendar.full-sync';

declare module '../../common/jobs' {
  interface JobPayloads {
    // The teacher travels with the lesson: a deleted lesson can no longer tell whose it was.
    'calendar.sync': { lessonId: string; teacherId: string };
    'calendar.full-sync': { teacherId: string };
  }
}

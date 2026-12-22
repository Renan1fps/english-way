/** How long before its start a lesson can already be logged. */
export const LOG_AHEAD_MS = 2 * 60 * 60 * 1000;

type LoggableLesson = { status: string; startsAt: Date };

export function isLoggable({ status, startsAt }: LoggableLesson, now: Date): boolean {
  if (status === 'completed' || status === 'no_show') return true;
  return status === 'scheduled' && startsAt.getTime() - now.getTime() <= LOG_AHEAD_MS;
}

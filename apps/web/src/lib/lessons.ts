import {
  CalendarCheckIcon,
  CalendarClockIcon,
  CalendarXIcon,
  UserXIcon,
  type LucideIcon,
} from 'lucide-react';
import type { components } from '@/lib/api/schema';
import { dayOf } from '@/lib/time';

export type Lesson = components['schemas']['LessonDto'];
export type LessonStatus = Lesson['status'];

type StatusView = { label: string; icon: LucideIcon };

export const LESSON_STATUS: Record<LessonStatus, StatusView> = {
  scheduled: { label: 'Agendada', icon: CalendarClockIcon },
  completed: { label: 'Concluída', icon: CalendarCheckIcon },
  canceled: { label: 'Cancelada', icon: CalendarXIcon },
  no_show: { label: 'Falta', icon: UserXIcon },
};

const MINUTE_MS = 60_000;
// The API accepts a log from this long before the lesson starts.
const LOG_AHEAD_MS = 2 * 60 * MINUTE_MS;

export const hasStarted = ({ startsAt }: Lesson, now: Date): boolean =>
  new Date(startsAt).getTime() <= now.getTime();

export const hasEnded = ({ startsAt, durationMin }: Lesson, now: Date): boolean =>
  new Date(startsAt).getTime() + durationMin * MINUTE_MS <= now.getTime();

export function isLoggable({ status, startsAt }: Lesson, now: Date): boolean {
  if (status === 'completed' || status === 'no_show') return true;
  return status === 'scheduled' && new Date(startsAt).getTime() - now.getTime() <= LOG_AHEAD_MS;
}

// The API has no read of one lesson, so the day travels in the link to find it in that day's list.
export function lessonHref(
  lesson: Pick<Lesson, 'id' | 'startsAt'>,
  timeZone: string,
  page: '' | '/registro' = '',
): string {
  return `/app/aulas/${lesson.id}${page}?dia=${dayOf(lesson.startsAt, timeZone)}`;
}

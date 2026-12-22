// The student area's view of the API types, shared by server and client components.
import type { components } from '@/lib/api/schema';

export type Lesson = components['schemas']['StudentLessonDto'];
export type LessonDetail = components['schemas']['StudentLessonDetailDto'];
export type LessonPage = components['schemas']['StudentLessonsDto'];
export type SharedLog = components['schemas']['SharedLogDto'];
export type Overview = components['schemas']['OverviewDto'];
export type Charge = components['schemas']['StudentChargeDto'];
export type Makeup = components['schemas']['MakeupDto'];
export type MakeupSlot = components['schemas']['MakeupSlotDto'];
export type VocabularyPage = components['schemas']['VocabularyDto'];
export type VocabularyEntry = components['schemas']['VocabularyEntryDto'];
export type Homework = components['schemas']['HomeworkDto'];
export type Material = components['schemas']['StudentMaterialDto'];
export type Progress = components['schemas']['ProgressDto'];
export type InvitePreview = components['schemas']['InvitePreviewDto'];
export type LessonScope = 'upcoming' | 'past';

export const studentPath = (sid: string, page = '') => `/aluno/${sid}${page}`;

const LESSON_STATUS_LABELS: Record<Lesson['status'], string> = {
  scheduled: 'Marcada',
  completed: 'Realizada',
  canceled: 'Cancelada',
  no_show: 'Falta',
};

export const lessonStatusLabel = (status: Lesson['status']) => LESSON_STATUS_LABELS[status];

const MINUTE_MS = 60_000;

export function hasEnded({ startsAt, durationMin }: Lesson, now: Date): boolean {
  return new Date(startsAt).getTime() + durationMin * MINUTE_MS <= now.getTime();
}

export const isOpenCharge = ({ status }: Charge) => status === 'pending' || status === 'overdue';

// What is still to pay, the one due first at the top.
export function openCharges(charges: Charge[]): Charge[] {
  return charges.filter(isOpenCharge).sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}

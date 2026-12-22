'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { teacherErrorMessage } from '@/lib/errors';
import type { Lesson, LessonStatus } from '@/lib/lessons';
import { addDays, today } from '@/lib/time';

// Every query under 'lessons' holds a Lesson[], so one updater can patch all of them.
const LESSONS_KEY = ['lessons'];
// Used when a link carries no day: the widest range the API lists, centred on today.
const DAYS_BEFORE = 30;
const DAYS_AFTER = 31;

export type Period = { from: string; to: string };

export function useLessons({ from, to }: Period) {
  return useQuery({
    queryKey: ['lessons', 'period', from, to],
    queryFn: () => unwrap(api.GET('/teacher/lessons', { params: { query: { from, to } } })),
  });
}

export function usePendingLessons() {
  return useQuery({
    queryKey: ['lessons', 'pending'],
    queryFn: () => unwrap(api.GET('/teacher/lessons/pending-confirmation')),
  });
}

type LessonRef = { id: string; day?: string; timeZone: string };

/** `data` is null when the lesson is not in the days searched. */
export function useLesson({ id, day, timeZone }: LessonRef) {
  const now = today(timeZone);
  const from = day ?? addDays(now, -DAYS_BEFORE);
  const to = day ?? addDays(now, DAYS_AFTER);
  return useQuery({
    queryKey: ['lessons', 'period', from, to],
    queryFn: () => unwrap(api.GET('/teacher/lessons', { params: { query: { from, to } } })),
    select: (lessons) => lessons.find((lesson) => lesson.id === id) ?? null,
  });
}

export async function refreshLessons(queryClient: QueryClient) {
  await Promise.all(
    [LESSONS_KEY, ['timeline'], ['credits']].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}

/** Shows the new status at once; `rollback` puts the lists back if the API refuses. */
export async function applyStatus(queryClient: QueryClient, id: string, status: LessonStatus) {
  await queryClient.cancelQueries({ queryKey: LESSONS_KEY });
  const snapshot = queryClient.getQueriesData<Lesson[]>({ queryKey: LESSONS_KEY });
  queryClient.setQueriesData<Lesson[]>({ queryKey: LESSONS_KEY }, (lessons) =>
    lessons?.map((lesson) => (lesson.id === id ? { ...lesson, status } : lesson)),
  );
  return {
    rollback: () => snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data)),
  };
}

export function warnNoCredits(warnings: 'NO_CREDITS'[]) {
  if (warnings.includes('NO_CREDITS')) {
    toast.warning('O aluno não tem créditos no pacote. A aula foi registrada mesmo assim.');
  }
}

export type Attendance = { id: string; status: 'completed' | 'no_show' };

function sendAttendance({ id, status }: Attendance) {
  const params = { path: { id } };
  return status === 'completed'
    ? unwrap(api.POST('/teacher/lessons/{id}/complete', { params }))
    : unwrap(api.POST('/teacher/lessons/{id}/no-show', { params }));
}

export function useAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendAttendance,
    onMutate: ({ id, status }: Attendance) => applyStatus(queryClient, id, status),
    onSuccess: ({ warnings }, { status }) => {
      toast.success(status === 'completed' ? 'Aula concluída' : 'Falta registrada');
      warnNoCredits(warnings);
    },
    onError: (error, _attendance, context) => {
      context?.rollback();
      toast.error(teacherErrorMessage(error));
    },
    onSettled: () => refreshLessons(queryClient),
  });
}

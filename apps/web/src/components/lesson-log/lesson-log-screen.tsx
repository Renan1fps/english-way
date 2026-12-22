'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BackLink } from '@/components/layout/back-link';
import { useLesson } from '@/components/lessons/queries';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { api } from '@/lib/api/client';
import { ApiError, unwrap } from '@/lib/api/errors';
import { lessonHref } from '@/lib/lessons';
import type { LessonLog } from '@/lib/lesson-log';
import { dayLabel, dayOf, timeOf } from '@/lib/time';
import { LessonLogForm } from './lesson-log-form';

// A lesson with no log yet is an empty form, not an error.
async function fetchLog(id: string): Promise<LessonLog | null> {
  try {
    return await unwrap(api.GET('/teacher/lessons/{id}/log', { params: { path: { id } } }));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'LESSON_LOG_NOT_FOUND') return null;
    throw error;
  }
}

type LessonLogScreenProps = { id: string; day?: string; timeZone: string };

export function LessonLogScreen({ id, day, timeZone }: LessonLogScreenProps) {
  const router = useRouter();
  const lesson = useLesson({ id, day, timeZone });
  const log = useQuery({ queryKey: ['lesson-log', id], queryFn: () => fetchLog(id), gcTime: 0 });
  const failed = log.isError ? log : lesson;
  const backHref = lesson.data ? lessonHref(lesson.data, timeZone) : '/app';
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href={backHref} label="Aula" />
      <header className="grid gap-1">
        <h1 className="text-screen-title">Registro da aula</h1>
        {lesson.data && (
          <p className="break-words text-muted-foreground">
            {lesson.data.studentName} · {dayLabel(dayOf(lesson.data.startsAt, timeZone))},{' '}
            {timeOf(lesson.data.startsAt, timeZone)}
          </p>
        )}
      </header>
      {failed.isError && <LoadError error={failed.error} onRetry={() => void failed.refetch()} />}
      {log.isPending && <ListSkeleton label="Carregando registro" />}
      {log.data !== undefined && (
        <LessonLogForm lessonId={id} saved={log.data} onSaved={() => router.push(backHref)} />
      )}
    </div>
  );
}

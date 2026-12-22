'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { BackLink } from '@/components/layout/back-link';
import { useLesson } from '@/components/lessons/queries';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { lessonHref } from '@/lib/lessons';
import { dayLabel, dayOf, timeOf } from '@/lib/time';
import { LessonLogForm } from './lesson-log-form';
import { useLessonLog } from './queries';

type LessonLogScreenProps = { id: string; day?: string; timeZone: string };

export function LessonLogScreen({ id, day, timeZone }: LessonLogScreenProps) {
  const router = useRouter();
  const lesson = useLesson({ id, day, timeZone });
  const log = useLessonLog(id);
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
      {/* Waits for a fresh read: the form starts from it, and a cached log may be outdated. */}
      {!log.isError && !log.isFetchedAfterMount && <ListSkeleton label="Carregando registro" />}
      {log.data !== undefined && log.isFetchedAfterMount && (
        <LessonLogForm lessonId={id} saved={log.data} onSaved={() => router.push(backHref)} />
      )}
    </div>
  );
}

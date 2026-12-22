'use client';

import * as React from 'react';
import Link from 'next/link';
import { useAttendance, usePendingLessons } from '@/components/lessons/queries';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { lessonHref, type Lesson } from '@/lib/lessons';
import { dayLabel, dayOf, timeOf } from '@/lib/time';

export function PendingLessons({ timeZone }: { timeZone: string }) {
  const pending = usePendingLessons();
  const attendance = useAttendance();
  // A lesson confirmed a moment ago is still in the cache with its new status.
  const waiting = pending.data?.filter((lesson) => lesson.status === 'scheduled') ?? [];
  if (waiting.length === 0) return null;
  return (
    <section aria-labelledby="pendentes" className="grid max-w-[720px] gap-3">
      <h2 id="pendentes" className="text-title">
        Aguardando confirmação
      </h2>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {waiting.map((lesson) => (
            <PendingRow
              key={lesson.id}
              lesson={lesson}
              timeZone={timeZone}
              onConfirm={(status) => attendance.mutate({ id: lesson.id, status })}
            />
          ))}
        </ul>
      </Card>
    </section>
  );
}

type PendingRowProps = {
  lesson: Lesson;
  timeZone: string;
  onConfirm: (status: 'completed' | 'no_show') => void;
};

function PendingRow({ lesson, timeZone, onConfirm }: PendingRowProps) {
  const { startsAt, studentName } = lesson;
  return (
    <li aria-label={studentName} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <Link href={lessonHref(lesson, timeZone)} className="grid min-h-11 min-w-0 content-center">
        <span className="font-medium break-words">{studentName}</span>
        <span className="text-label text-muted-foreground">
          {dayLabel(dayOf(startsAt, timeZone))}, {timeOf(startsAt, timeZone)}
        </span>
      </Link>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => onConfirm('completed')}>
          Concluída
        </Button>
        <Button variant="outline" size="sm" onClick={() => onConfirm('no_show')}>
          Faltou
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link href={lessonHref(lesson, timeZone, '/registro')}>Registrar</Link>
        </Button>
      </div>
    </li>
  );
}

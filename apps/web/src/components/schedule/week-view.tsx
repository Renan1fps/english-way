import * as React from 'react';
import { EmptyState } from '@/components/states/states';
import type { Lesson } from '@/lib/lessons';
import { dayLabel, dayOf, weekDays } from '@/lib/time';
import { cn } from '@/lib/utils';
import { LessonCard } from './lesson-card';

type WeekViewProps = { lessons: Lesson[]; monday: string; timeZone: string; currentDay: string };

// One list for both sizes: stacked days on a phone, seven columns on a wide screen. A day with
// no lesson only takes room in the grid.
export function WeekView({ lessons, monday, timeZone, currentDay }: WeekViewProps) {
  const days = weekDays(monday).map((day) => ({
    day,
    lessons: lessons.filter((lesson) => dayOf(lesson.startsAt, timeZone) === day),
  }));
  return (
    <>
      {lessons.length === 0 && (
        <div className="max-w-[720px] xl:hidden">
          <EmptyState message="Nenhuma aula nesta semana. Marque uma aula ou crie um contrato com horários fixos no perfil do aluno." />
        </div>
      )}
      <div className="grid max-w-[720px] grid-cols-1 gap-5 xl:max-w-none xl:grid-cols-7 xl:gap-2">
        {days.map(({ day, lessons: ofDay }) => (
          <section
            key={day}
            aria-label={dayLabel(day)}
            className={cn(
              'grid min-w-0 content-start gap-2',
              ofDay.length === 0 && 'max-xl:hidden',
            )}
          >
            <h2
              aria-current={day === currentDay ? 'date' : undefined}
              className="justify-self-start rounded-pill py-1 text-label first-letter:uppercase aria-[current=date]:bg-blue-pale aria-[current=date]:px-3 aria-[current=date]:text-blue-hover"
            >
              {dayLabel(day)}
              {day === currentDay && <span className="sr-only"> (hoje)</span>}
            </h2>
            <ul className="grid gap-2">
              {ofDay.map((lesson) => (
                <LessonCard key={lesson.id} lesson={lesson} timeZone={timeZone} />
              ))}
            </ul>
            {ofDay.length === 0 && <p className="text-label text-muted-foreground">Sem aulas</p>}
          </section>
        ))}
      </div>
    </>
  );
}

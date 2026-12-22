'use client';

import * as React from 'react';
import { useLessons } from '@/components/lessons/queries';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { hasEnded, type Lesson } from '@/lib/lessons';
import { addDays, today, weekStart } from '@/lib/time';
import { NewLessonSheet } from './new-lesson-sheet';
import { NowCard } from './now-card';
import { PendingLessons } from './pending-lessons';
import { WeekSwitcher } from './week-switcher';
import { WeekView } from './week-view';

const LAST_DAY_OF_WEEK = 6;
const WEEK_PARAM = 'semana';

type AgendaProps = { timeZone: string; initialWeek?: string; children?: React.ReactNode };

// The week is kept in the address, so coming back from a lesson returns to the same week.
function useWeek(initialWeek: string) {
  const [monday, setMonday] = React.useState(initialWeek);
  const change = (next: string) => {
    setMonday(next);
    const url = new URL(window.location.href);
    url.searchParams.set(WEEK_PARAM, next);
    window.history.replaceState(window.history.state, '', url);
  };
  return [monday, change] as const;
}

function nextLesson(lessons: Lesson[], now: Date): Lesson | undefined {
  return lessons.find((lesson) => lesson.status === 'scheduled' && !hasEnded(lesson, now));
}

export function Agenda({ timeZone, initialWeek, children }: AgendaProps) {
  const now = new Date();
  const currentDay = today(timeZone, now);
  const currentMonday = weekStart(currentDay);
  const [monday, setMonday] = useWeek(weekStart(initialWeek ?? currentDay));
  const lessons = useLessons({ from: monday, to: addDays(monday, LAST_DAY_OF_WEEK) });
  const next = monday === currentMonday && nextLesson(lessons.data ?? [], now);
  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex max-w-[720px] flex-wrap items-center justify-between gap-3">
        <h1 className="text-screen-title">Agenda</h1>
        <NewLessonSheet timeZone={timeZone} day={currentDay} />
      </div>
      {next && (
        <div className="max-w-[720px]">
          <NowCard lesson={next} timeZone={timeZone} now={now} />
        </div>
      )}
      <PendingLessons timeZone={timeZone} />
      {children}
      <WeekSwitcher monday={monday} currentMonday={currentMonday} onChange={setMonday} />
      {lessons.isError && (
        <LoadError error={lessons.error} onRetry={() => void lessons.refetch()} />
      )}
      {lessons.isPending && <ListSkeleton label="Carregando aulas" />}
      {lessons.data && (
        <WeekView
          lessons={lessons.data}
          monday={monday}
          timeZone={timeZone}
          currentDay={currentDay}
        />
      )}
    </div>
  );
}

import * as React from 'react';
import type { Metadata } from 'next';
import { LessonLogScreen } from '@/components/lesson-log/lesson-log-screen';
import { getTeacherTimeZone } from '@/lib/teacher';
import { isDay } from '@/lib/time';

export const metadata: Metadata = { title: 'Registro da aula' };

type LogPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dia?: string }>;
};

export default async function LessonLogPage({ params, searchParams }: LogPageProps) {
  const [{ id }, { dia }, timeZone] = await Promise.all([
    params,
    searchParams,
    getTeacherTimeZone(),
  ]);
  return <LessonLogScreen id={id} day={isDay(dia) ? dia : undefined} timeZone={timeZone} />;
}

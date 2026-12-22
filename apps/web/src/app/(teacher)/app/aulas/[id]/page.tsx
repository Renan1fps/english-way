import * as React from 'react';
import type { Metadata } from 'next';
import { LessonScreen } from '@/components/lessons/lesson-screen';
import { getTeacherTimeZone } from '@/lib/teacher';
import { isDay } from '@/lib/time';

export const metadata: Metadata = { title: 'Aula' };

type LessonPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dia?: string }>;
};

export default async function LessonPage({ params, searchParams }: LessonPageProps) {
  const [{ id }, { dia }, timeZone] = await Promise.all([
    params,
    searchParams,
    getTeacherTimeZone(),
  ]);
  return <LessonScreen id={id} day={isDay(dia) ? dia : undefined} timeZone={timeZone} />;
}

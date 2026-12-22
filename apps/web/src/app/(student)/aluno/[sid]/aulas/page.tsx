import * as React from 'react';
import type { Metadata } from 'next';
import { LessonTabs } from '@/components/student/lesson-tabs';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment } from '@/lib/api/student';

export const metadata: Metadata = { title: 'Aulas' };

type PageProps = { params: Promise<{ sid: string }> };

export default async function StudentLessonsPage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const upcoming = await unwrap(
    client.GET('/student/enrollments/{sid}/lessons', {
      params: { path: { sid }, query: { scope: 'upcoming' } },
    }),
  );
  return (
    <div className="grid gap-4">
      <h1 className="text-screen-title">Aulas</h1>
      <LessonTabs studentId={sid} timeZone={teacherTimezone} upcoming={upcoming} />
    </div>
  );
}

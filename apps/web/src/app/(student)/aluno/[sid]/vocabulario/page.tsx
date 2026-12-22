import * as React from 'react';
import type { Metadata } from 'next';
import { VocabularyList } from '@/components/student/vocabulary-list';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment } from '@/lib/api/student';

export const metadata: Metadata = { title: 'Vocabulário' };

type PageProps = { params: Promise<{ sid: string }> };

export default async function VocabularyPage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const firstPage = await unwrap(
    client.GET('/student/enrollments/{sid}/vocabulary', { params: { path: { sid } } }),
  );
  return (
    <div className="grid gap-4">
      <h1 className="text-screen-title">Vocabulário</h1>
      <VocabularyList studentId={sid} timeZone={teacherTimezone} firstPage={firstPage} />
    </div>
  );
}

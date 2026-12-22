import * as React from 'react';
import type { Metadata } from 'next';
import { BackLink } from '@/components/layout/back-link';
import { MakeupBooking } from '@/components/student/makeup-booking';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment } from '@/lib/api/student';
import { studentPath } from '@/lib/student';

export const metadata: Metadata = { title: 'Reposições' };

type PageProps = { params: Promise<{ sid: string }> };

export default async function MakeupsPage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const makeups = await unwrap(
    client.GET('/student/enrollments/{sid}/makeups', { params: { path: { sid } } }),
  );
  return (
    <div className="grid gap-4">
      <BackLink href={studentPath(sid)} label="Início" />
      <h1 className="text-screen-title">Reposições</h1>
      <MakeupBooking studentId={sid} timeZone={teacherTimezone} makeups={makeups} />
    </div>
  );
}

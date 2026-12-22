import * as React from 'react';
import type { Metadata } from 'next';
import { OnboardingChecklist } from '@/components/onboarding/checklist';
import { Agenda } from '@/components/schedule/agenda';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { getTeacherTimeZone } from '@/lib/teacher';
import { isDay } from '@/lib/time';

export const metadata: Metadata = { title: 'Agenda' };

type SchedulePageProps = { searchParams: Promise<{ semana?: string }> };

export default async function SchedulePage({ searchParams }: SchedulePageProps) {
  const timeZone = await getTeacherTimeZone();
  const { semana } = await searchParams;
  const client = await createServerApiClient();
  const [students, policy] = await Promise.all([
    unwrap(client.GET('/teacher/students')),
    unwrap(client.GET('/teacher/policy')),
  ]);
  const hasStudents = students.length > 0;
  const hasPolicy = policy.isConfigured;
  return (
    <Agenda timeZone={timeZone} initialWeek={isDay(semana) ? semana : undefined}>
      {!(hasStudents && hasPolicy) && (
        <div className="max-w-[720px]">
          <OnboardingChecklist hasStudents={hasStudents} hasPolicy={hasPolicy} />
        </div>
      )}
    </Agenda>
  );
}

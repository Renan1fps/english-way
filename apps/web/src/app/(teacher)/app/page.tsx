import * as React from 'react';
import type { Metadata } from 'next';
import { OnboardingChecklist } from '@/components/onboarding/checklist';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';

export const metadata: Metadata = { title: 'Agenda' };

export default async function SchedulePage() {
  const client = await createServerApiClient();
  const [students, policy] = await Promise.all([
    unwrap(client.GET('/teacher/students')),
    unwrap(client.GET('/teacher/policy')),
  ]);
  const hasStudents = students.length > 0;
  const hasPolicy = policy.isConfigured;
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-6">
      <div className="grid gap-2">
        <h1 className="text-screen-title">Agenda</h1>
        <p className="text-body text-muted-foreground">Suas aulas do dia aparecem aqui.</p>
      </div>
      {!(hasStudents && hasPolicy) && (
        <OnboardingChecklist hasStudents={hasStudents} hasPolicy={hasPolicy} />
      )}
    </div>
  );
}

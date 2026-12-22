import * as React from 'react';
import { redirect } from 'next/navigation';
import { TeacherShell } from '@/components/layout/teacher-shell';
import { SubscriptionBanner } from '@/components/subscription/subscription-banner';
import { TrialBanner } from '@/components/teacher/trial-banner';
import { getMe } from '@/lib/api/me';
import { homeFor, SIGN_IN_PATH } from '@/lib/session';
import { trialDaysLeft } from '@/lib/trial';

export default async function TeacherLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const me = await getMe();
  if (!me) redirect(SIGN_IN_PATH);
  if (!me.teacher) redirect(me.enrollments.length ? homeFor(me) : SIGN_IN_PATH);
  const { subscriptionStatus, trialEndsAt } = me.teacher;
  return (
    <TeacherShell>
      {subscriptionStatus === 'trialing' && (
        <TrialBanner daysLeft={trialDaysLeft(trialEndsAt, new Date())} />
      )}
      <SubscriptionBanner status={subscriptionStatus} />
      {children}
    </TeacherShell>
  );
}

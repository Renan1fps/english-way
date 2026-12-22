import * as React from 'react';
import { redirect } from 'next/navigation';
import { TeacherShell } from '@/components/layout/teacher-shell';
import { SubscriptionBanner } from '@/components/subscription/subscription-banner';
import { TrialBanner } from '@/components/teacher/trial-banner';
import { UnverifiedNotice } from '@/components/teacher/unverified-notice';
import { getMe } from '@/lib/api/me';
import { redirectToSignIn } from '@/lib/api/sign-in';
import { homeFor, SIGN_IN_PATH } from '@/lib/session';
import { trialDaysLeft } from '@/lib/trial';

export default async function TeacherLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const me = await getMe();
  if (!me) return redirectToSignIn();
  if (!me.teacher) redirect(me.enrollments.length ? homeFor(me) : SIGN_IN_PATH);
  const { subscriptionStatus, trialEndsAt } = me.teacher;
  return (
    <TeacherShell>
      {subscriptionStatus === 'trialing' && (
        <TrialBanner daysLeft={trialDaysLeft(trialEndsAt, new Date())} />
      )}
      <SubscriptionBanner status={subscriptionStatus} />
      {!me.emailVerified && <UnverifiedNotice email={me.email} />}
      {children}
    </TeacherShell>
  );
}

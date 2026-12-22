import * as React from 'react';
import type { Metadata } from 'next';
import { SubscriptionScreen } from '@/components/subscription/subscription-screen';
import { getTeacherTimeZone } from '@/lib/teacher';

export const metadata: Metadata = { title: 'Assinatura' };

export default async function SubscriptionPage() {
  return <SubscriptionScreen timeZone={await getTeacherTimeZone()} />;
}

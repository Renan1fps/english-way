import * as React from 'react';
import type { Metadata } from 'next';
import { SubscriptionScreen } from '@/components/subscription/subscription-screen';
import { getTeacherTimeZone } from '@/lib/teacher';

export const metadata: Metadata = { title: 'Assinatura' };

type SubscriptionPageProps = { searchParams: Promise<{ pagamento?: string }> };

export default async function SubscriptionPage({ searchParams }: SubscriptionPageProps) {
  // `?pagamento=ok` is where the payment provider sends the teacher back.
  const [{ pagamento }, timeZone] = await Promise.all([searchParams, getTeacherTimeZone()]);
  return <SubscriptionScreen timeZone={timeZone} isBackFromPayment={pagamento === 'ok'} />;
}

import * as React from 'react';
import type { Metadata } from 'next';
import { CalendarScreen } from '@/components/integrations/calendar-screen';
import { BackLink } from '@/components/layout/back-link';

export const metadata: Metadata = { title: 'Google Agenda' };

type CalendarPageProps = { searchParams: Promise<{ calendar?: string }> };

export default async function CalendarSettingsPage({ searchParams }: CalendarPageProps) {
  const { calendar } = await searchParams;
  const outcome = calendar === 'ok' || calendar === 'erro' ? calendar : undefined;
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app/configuracoes" label="Configurações" />
      <h1 className="text-screen-title">Google Agenda</h1>
      <CalendarScreen outcome={outcome} />
    </div>
  );
}

import * as React from 'react';
import type { Metadata } from 'next';
import { AvailabilityEditor } from '@/components/availability/availability-editor';
import { BackLink } from '@/components/layout/back-link';

export const metadata: Metadata = { title: 'Disponibilidade' };

export default function AvailabilityPage() {
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app/configuracoes" label="Configurações" />
      <header className="grid gap-2">
        <h1 className="text-screen-title">Disponibilidade</h1>
        <p className="max-w-[65ch] text-muted-foreground">
          Os períodos em que você dá aula. As reposições só podem ser marcadas dentro deles.
        </p>
      </header>
      <AvailabilityEditor />
    </div>
  );
}

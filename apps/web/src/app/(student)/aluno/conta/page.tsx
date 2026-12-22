import * as React from 'react';
import type { Metadata } from 'next';
import { PrivacySection } from '@/components/account/privacy-section';
import { BackLink } from '@/components/layout/back-link';
import { requireMe } from '@/lib/api/student';

export const metadata: Metadata = { title: 'Sua conta' };

export default async function StudentAccountPage() {
  const { name, email } = await requireMe();
  return (
    <div className="min-h-dvh bg-wash">
      <main className="mx-auto grid w-full max-w-[640px] gap-6 px-4 pt-6 pb-10">
        <BackLink href="/aluno" label="Voltar" />
        <header className="grid gap-1">
          <h1 className="text-screen-title">Sua conta</h1>
          <p className="text-label text-muted-foreground wrap-anywhere">
            {name} · {email}
          </p>
        </header>
        <PrivacySection role="student" />
      </main>
    </div>
  );
}

import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronRightIcon } from 'lucide-react';
import { PrivacySection } from '@/components/account/privacy-section';
import { SignOutButton } from '@/components/account/sign-out-button';
import { ProfileForm } from '@/components/settings/profile-form';
import { Card } from '@/components/ui/card';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';

export const metadata: Metadata = { title: 'Configurações' };

const SECTIONS = [
  {
    href: '/app/configuracoes/disponibilidade',
    title: 'Disponibilidade',
    summary: 'Os períodos em que você dá aula',
  },
  {
    href: '/app/configuracoes/politica',
    title: 'Política de aulas',
    summary: 'Cancelamentos, reposições e pacotes',
  },
  {
    href: '/app/configuracoes/pagamentos',
    title: 'Pagamentos',
    summary: 'Receber dos alunos pela plataforma',
  },
  {
    href: '/app/configuracoes/google-agenda',
    title: 'Google Agenda',
    summary: 'Suas aulas na sua agenda',
  },
  { href: '/app/assinatura', title: 'Assinatura', summary: 'Seu plano no TeacherHub' },
];

// The list is made on the server, so the browser renders the same options.
function timeZonesWith(current: string): string[] {
  const zones = Intl.supportedValuesOf('timeZone');
  return zones.includes(current) ? zones : [current, ...zones];
}

type SettingsPageProps = { searchParams: Promise<{ calendar?: string }> };

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  // Where the API sends the browser back after Google.
  const { calendar } = await searchParams;
  if (calendar) {
    redirect(`/app/configuracoes/google-agenda?${new URLSearchParams({ calendar })}`);
  }
  const client = await createServerApiClient();
  const { displayName, phone, timezone } = await unwrap(client.GET('/teacher/profile'));
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-6">
      <h1 className="text-screen-title">Configurações</h1>
      <Card className="gap-0 divide-y py-0">
        {SECTIONS.map(({ href, title, summary }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-16 items-center justify-between gap-3 py-3"
          >
            <span className="grid">
              <span className="font-medium">{title}</span>
              <span className="text-label text-muted-foreground">{summary}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
          </Link>
        ))}
      </Card>
      <section aria-labelledby="perfil" className="grid gap-4">
        <h2 id="perfil" className="text-title">
          Perfil
        </h2>
        <ProfileForm
          profile={{ displayName, phone: phone ?? '', timezone }}
          timeZones={timeZonesWith(timezone)}
        />
      </section>
      <PrivacySection role="teacher" />
      <SignOutButton />
    </div>
  );
}

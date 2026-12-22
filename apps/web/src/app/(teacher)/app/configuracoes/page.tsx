import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRightIcon } from 'lucide-react';
import { SignOutButton } from '@/components/account/sign-out-button';
import { ProfileForm } from '@/components/settings/profile-form';
import { Card } from '@/components/ui/card';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';

export const metadata: Metadata = { title: 'Configurações' };

// The list is made on the server, so the browser renders the same options.
function timeZonesWith(current: string): string[] {
  const zones = Intl.supportedValuesOf('timeZone');
  return zones.includes(current) ? zones : [current, ...zones];
}

export default async function SettingsPage() {
  const client = await createServerApiClient();
  const { displayName, phone, timezone } = await unwrap(client.GET('/teacher/profile'));
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-6">
      <h1 className="text-screen-title">Configurações</h1>
      <Card className="gap-0 divide-y py-0">
        <Link
          href="/app/configuracoes/disponibilidade"
          className="flex min-h-16 items-center justify-between gap-3 py-3"
        >
          <span className="grid">
            <span className="font-medium">Disponibilidade</span>
            <span className="text-label text-muted-foreground">
              Os períodos em que você dá aula
            </span>
          </span>
          <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
        </Link>
        <Link
          href="/app/configuracoes/politica"
          className="flex min-h-16 items-center justify-between gap-3 py-3"
        >
          <span className="grid">
            <span className="font-medium">Política de aulas</span>
            <span className="text-label text-muted-foreground">
              Cancelamentos, reposições e pacotes
            </span>
          </span>
          <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
        </Link>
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
      <SignOutButton />
    </div>
  );
}

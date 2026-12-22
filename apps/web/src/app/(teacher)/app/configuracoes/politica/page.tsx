import * as React from 'react';
import type { Metadata } from 'next';
import { BackLink } from '@/components/layout/back-link';
import { PolicyWizard } from '@/components/policy/policy-wizard';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';

export const metadata: Metadata = { title: 'Política de aulas' };

export default async function PolicyPage() {
  const client = await createServerApiClient();
  const policy = await unwrap(client.GET('/teacher/policy'));
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app/configuracoes" label="Configurações" />
      <div className="grid gap-2">
        <h1 className="text-screen-title">Política de aulas</h1>
        <p className="text-body text-muted-foreground">
          Vale para todos os alunos. No perfil de cada um você pode mudar o que for diferente.
        </p>
      </div>
      <PolicyWizard initial={policy} />
    </div>
  );
}

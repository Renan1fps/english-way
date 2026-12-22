'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { formatDate } from '@/lib/format';

type Reason = components['schemas']['CreditEntryDto']['reason'];

const REASON_LABELS: Record<Reason, string> = {
  purchase: 'Pacote comprado',
  consumed: 'Aula usada',
  refunded: 'Crédito devolvido',
  expired: 'Crédito vencido',
};

type LedgerProps = { studentId: string; timeZone: string; hasPack: boolean };

// Shown to a student who buys packs, or who has bought one before.
export function CreditsLedger({ studentId, timeZone, hasPack }: LedgerProps) {
  const credits = useQuery({
    queryKey: ['credits', studentId],
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/credits', { params: { path: { id: studentId } } })),
  });
  if (credits.isError) {
    return <LoadError error={credits.error} onRetry={() => void credits.refetch()} />;
  }
  if (!credits.data) return <ListSkeleton label="Carregando créditos" />;
  const { balance, entries } = credits.data;
  if (!hasPack && entries.length === 0) return null;
  return (
    <section aria-labelledby="creditos" className="grid gap-3">
      <h2 id="creditos" className="text-title">
        Créditos de pacote: {balance}
      </h2>
      {entries.length > 0 && (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {entries.map(({ id, reason, delta, createdAt, expiresAt }) => (
              <li key={id} className="flex justify-between gap-3 py-3">
                <span className="grid">
                  <span className="font-medium">{REASON_LABELS[reason]}</span>
                  <span className="text-label text-muted-foreground">
                    {formatDate(createdAt, timeZone)}
                    {reason === 'purchase' &&
                      expiresAt &&
                      ` · vale até ${formatDate(expiresAt, timeZone)}`}
                  </span>
                </span>
                <span className="font-medium">{delta > 0 ? `+${delta}` : delta}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}

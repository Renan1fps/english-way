'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CircleCheckIcon, ClockIcon, TriangleAlertIcon } from 'lucide-react';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { PlanNotice } from '@/components/subscription/plan-notice';
import { useIsOutsidePlan } from '@/components/subscription/queries';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { formatBRL, formatDate } from '@/lib/format';
import { ChargeRow } from './charge-row';
import { NewChargeSheet } from './new-charge-sheet';

type Billing = components['schemas']['StudentBillingDto'];

const STANDING = {
  em_dia: { label: 'Em dia', icon: CircleCheckIcon, variant: 'default' },
  pendente: { label: 'Pendente', icon: ClockIcon, variant: 'default' },
  atrasado: { label: 'Atrasado', icon: TriangleAlertIcon, variant: 'destructive' },
} as const;

type BillingPanelProps = { studentId: string; timeZone: string };

export function BillingPanel({ studentId, timeZone }: BillingPanelProps) {
  const isOutsidePlan = useIsOutsidePlan('charges');
  const billing = useQuery({
    queryKey: ['billing', studentId],
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/billing', { params: { path: { id: studentId } } })),
  });
  if (billing.isError) {
    return <LoadError error={billing.error} onRetry={() => void billing.refetch()} />;
  }
  if (billing.isPending) return <ListSkeleton label="Carregando cobranças" />;
  return (
    <div className="grid grid-cols-1 gap-3">
      <Standing billing={billing.data} timeZone={timeZone} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-title">Últimas cobranças</h2>
        {!isOutsidePlan && <NewChargeSheet timeZone={timeZone} studentId={studentId} />}
      </div>
      {isOutsidePlan && <PlanNotice message="Seu plano não inclui cobranças." />}
      <RecentCharges charges={billing.data.charges} timeZone={timeZone} />
      <Link
        href={`/app/cobrancas?aluno=${studentId}`}
        className="inline-flex min-h-11 items-center justify-self-start text-label text-primary"
      >
        Ver todas as cobranças
      </Link>
    </div>
  );
}

function Standing({ billing, timeZone }: { billing: Billing; timeZone: string }) {
  const { status, openCents, lastPaidAt } = billing;
  const { label, icon: Icon, variant } = STANDING[status];
  return (
    <Card className="items-start gap-2">
      <Badge variant={variant}>
        <Icon aria-hidden="true" />
        {label}
      </Badge>
      <p className="text-title">{formatBRL(openCents)} em aberto</p>
      <p className="text-label text-muted-foreground">
        {lastPaidAt
          ? `Último pagamento em ${formatDate(lastPaidAt, timeZone)}`
          : 'Nenhum pagamento registrado ainda.'}
      </p>
    </Card>
  );
}

function RecentCharges({ charges, timeZone }: { charges: Billing['charges']; timeZone: string }) {
  if (charges.length === 0) {
    return <EmptyState message="As cobranças deste aluno aparecem aqui." />;
  }
  return (
    <Card className="gap-0 py-0">
      <ul aria-label="Cobranças do aluno" className="divide-y">
        {charges.map((charge) => (
          <ChargeRow key={charge.id} charge={charge} timeZone={timeZone} showStudent={false} />
        ))}
      </ul>
    </Card>
  );
}

'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { TriangleAlertIcon } from 'lucide-react';
import { useStudents } from '@/components/students/queries';
import { PlanNotice } from '@/components/subscription/plan-notice';
import { useIsOutsidePlan } from '@/components/subscription/queries';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Card } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import type { ChargeStatus } from '@/lib/charges';
import { formatBRL } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ChargeRow } from './charge-row';
import { NewChargeSheet } from './new-charge-sheet';

const CHARGES_OUTSIDE_PLAN =
  'Seu plano não inclui cobranças. O que já existe continua aqui para consulta.';

const STATUS_TABS: { status: ChargeStatus; label: string; empty: string }[] = [
  { status: 'pending', label: 'Pendentes', empty: 'Nenhuma cobrança pendente.' },
  { status: 'overdue', label: 'Atrasadas', empty: 'Nenhuma cobrança atrasada.' },
  { status: 'paid', label: 'Pagas', empty: 'As cobranças pagas aparecem aqui.' },
  { status: 'canceled', label: 'Canceladas', empty: 'As cobranças canceladas aparecem aqui.' },
];

type ChargesScreenProps = { timeZone: string; initialStudentId?: string };

export function ChargesScreen({ timeZone, initialStudentId = '' }: ChargesScreenProps) {
  const [status, setStatus] = React.useState<ChargeStatus>('pending');
  const [studentId, setStudentId] = React.useState(initialStudentId);
  const isOutsidePlan = useIsOutsidePlan('charges');
  const charges = useQuery({
    queryKey: ['charges', { status, studentId }],
    queryFn: () =>
      unwrap(
        api.GET('/teacher/charges', {
          params: { query: { status, studentId: studentId || undefined } },
        }),
      ),
  });
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-screen-title">Cobranças</h1>
        {!isOutsidePlan && <NewChargeSheet timeZone={timeZone} />}
      </div>
      {isOutsidePlan && <PlanNotice message={CHARGES_OUTSIDE_PLAN} />}
      <Totals totals={charges.data?.totals} />
      <StudentFilter value={studentId} onChange={setStudentId} />
      <Tabs value={status} onValueChange={(value) => setStatus(value as ChargeStatus)}>
        <TabsList aria-label="Situação das cobranças">
          {STATUS_TABS.map((tab) => (
            <TabsTrigger key={tab.status} value={tab.status}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {STATUS_TABS.map((tab) => (
          <TabsContent key={tab.status} value={tab.status}>
            {charges.isError && (
              <LoadError error={charges.error} onRetry={() => void charges.refetch()} />
            )}
            {charges.isPending && <ListSkeleton label="Carregando cobranças" />}
            {charges.data?.charges.length === 0 && <EmptyState message={tab.empty} />}
            {Boolean(charges.data?.charges.length) && (
              <Card className="gap-0 py-0">
                <ul aria-label={tab.label} className="divide-y">
                  {charges.data?.charges.map((charge) => (
                    <ChargeRow key={charge.id} charge={charge} timeZone={timeZone} />
                  ))}
                </ul>
              </Card>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function Totals({ totals }: { totals?: components['schemas']['ChargeTotalsDto'] }) {
  const rows: [string, number | undefined][] = [
    ['Pendente', totals?.pendingCents],
    ['Atrasado', totals?.overdueCents],
    ['Recebido no mês', totals?.paidThisMonthCents],
  ];
  return (
    <Card className="py-0">
      <dl className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {rows.map(([label, cents]) => {
          const isLate = label === 'Atrasado' && Boolean(cents);
          return (
            <div
              key={label}
              className={cn(
                'flex items-center justify-between gap-3 py-3 sm:grid sm:justify-start sm:gap-0 sm:px-4 sm:first:pl-0',
                isLate && 'text-destructive',
              )}
            >
              <dt className="flex items-center gap-1 text-label">
                {isLate && <TriangleAlertIcon aria-hidden="true" className="size-4" />}
                {label}
              </dt>
              <dd className="text-title">{cents === undefined ? '–' : formatBRL(cents)}</dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}

function StudentFilter({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const students = useStudents();
  return (
    <label className="grid gap-1 text-label sm:max-w-xs">
      Aluno
      <NativeSelect value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Todos os alunos</option>
        {students.data?.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

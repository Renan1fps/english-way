'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { PlanList } from './plan-list';
import { SUBSCRIPTION_KEY, useSubscription, type Subscription } from './queries';

// Back from the provider, the screen asks again until the webhook has been applied.
const RETURN_REFETCH_MS = 5000;

const STATUS_LABELS: Record<Subscription['status'], string> = {
  trialing: 'Teste grátis',
  active: 'Ativa',
  past_due: 'Pagamento atrasado',
  canceled: 'Cancelada',
};

type ScreenProps = { timeZone: string; isBackFromPayment?: boolean };

export function SubscriptionScreen({ timeZone, isBackFromPayment = false }: ScreenProps) {
  const subscription = useSubscription(isBackFromPayment && RETURN_REFETCH_MS);
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <h1 className="text-screen-title">Assinatura</h1>
      {isBackFromPayment && (
        <p role="status" className="max-w-[65ch] text-muted-foreground">
          O plano muda aqui assim que o pagamento for confirmado. Pode levar alguns instantes.
        </p>
      )}
      {subscription.isError && (
        <LoadError error={subscription.error} onRetry={() => void subscription.refetch()} />
      )}
      {subscription.isPending && <ListSkeleton label="Carregando assinatura" />}
      {subscription.data && (
        <>
          <Status subscription={subscription.data} timeZone={timeZone} />
          <PlanList subscription={subscription.data} />
        </>
      )}
    </div>
  );
}

type StatusProps = { subscription: Subscription; timeZone: string };

function paidUntil({ subscription, timeZone }: StatusProps): string {
  const { currentPeriodEnd } = subscription;
  return currentPeriodEnd ? formatDate(currentPeriodEnd, timeZone) : 'o fim do período pago';
}

function trialDetail({ subscription, timeZone }: StatusProps): string {
  const { daysLeftInTrial, trialEndsAt } = subscription;
  const days = daysLeftInTrial === 1 ? 'Falta 1 dia' : `Faltam ${daysLeftInTrial} dias`;
  return `${days} de teste, até ${formatDate(trialEndsAt, timeZone)}. No teste está tudo liberado, sem limite de alunos.`;
}

function statusDetail(props: StatusProps): string | null {
  const { status, cancelAtPeriodEnd, currentPeriodEnd, checkoutAvailable } = props.subscription;
  if (status === 'trialing') return trialDetail(props);
  if (status === 'canceled') {
    return checkoutAvailable
      ? 'Assine um plano para voltar a fazer alterações.'
      : 'Sua conta está somente para leitura.';
  }
  if (cancelAtPeriodEnd) {
    return `Você não será mais cobrado e pode usar até ${paidUntil(props)}.`;
  }
  return currentPeriodEnd ? `Período até ${paidUntil(props)}.` : null;
}

const canCancel = ({ plan, status, cancelAtPeriodEnd }: Subscription) =>
  Boolean(plan) && status !== 'canceled' && !cancelAtPeriodEnd;

function Status(props: StatusProps) {
  const { status, plan, plans, cancelAtPeriodEnd } = props.subscription;
  const detail = statusDetail(props);
  const isLate = status === 'past_due' || status === 'canceled';
  const planName = plans.find(({ id }) => id === plan)?.name;
  return (
    <Card className="items-start gap-2">
      <Badge variant={isLate ? 'destructive' : 'default'}>
        {cancelAtPeriodEnd ? 'Cancelamento agendado' : STATUS_LABELS[status]}
      </Badge>
      {planName && <p className="text-title">Plano {planName}</p>}
      {detail && <p className="text-muted-foreground">{detail}</p>}
      {canCancel(props.subscription) && <CancelSubscription until={paidUntil(props)} />}
    </Card>
  );
}

function useCancelSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/teacher/subscription/cancel')),
    onSuccess: (subscription) => queryClient.setQueryData(SUBSCRIPTION_KEY, subscription),
  });
}

function CancelSubscription({ until }: { until: string }) {
  const cancel = useCancelSubscription();
  return (
    <ConfirmDialog
      title="Cancelar assinatura"
      description={`Você não será mais cobrado e continua usando até ${until}. Depois, a conta fica somente para leitura.`}
      confirmLabel="Cancelar assinatura"
      pending={cancel.isPending}
      error={cancel.error ? errorMessage(cancel.error) : undefined}
      onConfirm={() => cancel.mutateAsync()}
      trigger={
        <Button variant="ghost" size="sm" className="-ml-4 text-destructive">
          Cancelar assinatura
        </Button>
      }
    />
  );
}

'use client';

import * as React from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRightIcon } from 'lucide-react';
import { FormError } from '@/components/form/form-parts';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { errorMessage } from '@/lib/errors';
import { formatBRL, formatDate } from '@/lib/format';

type Subscription = components['schemas']['SubscriptionDto'];
type Plan = Subscription['plans'][number];

const STATUS_LABELS: Record<Subscription['status'], string> = {
  trialing: 'Teste grátis',
  active: 'Ativa',
  past_due: 'Pagamento atrasado',
  canceled: 'Cancelada',
};

const INTERVAL_LABELS: Record<Plan['interval'], string> = { month: 'por mês', year: 'por ano' };

export function SubscriptionScreen({ timeZone }: { timeZone: string }) {
  const subscription = useQuery({
    queryKey: ['subscription'],
    queryFn: () => unwrap(api.GET('/teacher/subscription')),
  });
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <h1 className="text-screen-title">Assinatura</h1>
      {subscription.isError && (
        <LoadError error={subscription.error} onRetry={() => void subscription.refetch()} />
      )}
      {subscription.isPending && <ListSkeleton label="Carregando assinatura" />}
      {subscription.data && (
        <>
          <Status subscription={subscription.data} timeZone={timeZone} />
          {subscription.data.status !== 'active' && <Plans subscription={subscription.data} />}
        </>
      )}
    </div>
  );
}

type StatusProps = { subscription: Subscription; timeZone: string };

function statusDetail({ subscription, timeZone }: StatusProps): string | null {
  const { status, daysLeftInTrial, trialEndsAt, currentPeriodEnd, checkoutAvailable } =
    subscription;
  if (status === 'trialing') {
    const days = daysLeftInTrial === 1 ? 'Falta 1 dia' : `Faltam ${daysLeftInTrial} dias`;
    return `${days} de teste, até ${formatDate(trialEndsAt, timeZone)}.`;
  }
  if (status === 'canceled') {
    return checkoutAvailable
      ? 'Assine um plano para voltar a fazer alterações.'
      : 'Sua conta está somente para leitura.';
  }
  return currentPeriodEnd ? `Período até ${formatDate(currentPeriodEnd, timeZone)}.` : null;
}

function Status(props: StatusProps) {
  const { status, plan } = props.subscription;
  const detail = statusDetail(props);
  const isLate = status === 'past_due' || status === 'canceled';
  return (
    <Card className="items-start gap-2">
      <Badge variant={isLate ? 'destructive' : 'default'}>{STATUS_LABELS[status]}</Badge>
      {plan && <p className="text-title">Plano {plan}</p>}
      {detail && <p className="text-muted-foreground">{detail}</p>}
    </Card>
  );
}

function Plans({ subscription }: { subscription: Subscription }) {
  const { plans, checkoutAvailable } = subscription;
  const checkout = useMutation({
    mutationFn: (planId: string) =>
      unwrap(api.POST('/teacher/subscription/checkout', { body: { planId } })),
    onSuccess: ({ checkoutUrl }) => window.location.assign(checkoutUrl),
  });
  return (
    <section aria-labelledby="planos" className="grid gap-3">
      <h2 id="planos" className="text-title">
        Planos
      </h2>
      <FormError message={checkout.error ? errorMessage(checkout.error) : undefined} />
      {plans.length === 0 && (
        <p className="text-muted-foreground">Nenhum plano disponível no momento.</p>
      )}
      {plans.map(({ id, priceCents, interval }) => (
        <Card key={id} className="flex-row flex-wrap items-center justify-between gap-3">
          <p className="grid">
            <span className="font-medium first-letter:uppercase">{id}</span>
            <span className="text-muted-foreground">
              {formatBRL(priceCents)} {INTERVAL_LABELS[interval]}
            </span>
          </p>
          {/* Unavailable, the label is the message: it keeps a readable contrast. */}
          <Button
            variant={checkoutAvailable ? 'default' : 'outline'}
            className={checkoutAvailable ? undefined : 'text-muted-foreground disabled:opacity-100'}
            disabled={!checkoutAvailable || checkout.isPending}
            onClick={() => checkout.mutate(id)}
          >
            {checkoutAvailable ? (
              <>
                Assinar plano
                <ArrowRightIcon aria-hidden="true" />
              </>
            ) : (
              'Pagamento ainda indisponível'
            )}
          </Button>
        </Card>
      ))}
    </section>
  );
}

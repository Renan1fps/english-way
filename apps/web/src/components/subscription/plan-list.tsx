'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowRightIcon } from 'lucide-react';
import { FormError } from '@/components/form/form-parts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { formatBRL } from '@/lib/format';
import type { Plan, PlanFeature, Subscription } from './queries';

const RECOMMENDED_PLAN: Plan['id'] = 'profissional';

const FEATURE_LABELS: Record<PlanFeature, string> = {
  charges: 'cobranças',
  calendar: 'Google Agenda',
  materials: 'materiais',
  csv_import: 'importação de planilha',
};

const BASE_FEATURES = 'Agenda, registro de aula, área do aluno e regras de cancelamento.';

function featureText({ features }: Plan): string {
  if (features.length === 0) return BASE_FEATURES;
  const extras = features.map((feature) => FEATURE_LABELS[feature]);
  return `Tudo do Início, mais ${new Intl.ListFormat('pt-BR').format(extras)}.`;
}

const limitText = ({ studentLimit }: Plan) =>
  studentLimit === null ? 'Alunos ilimitados' : `Até ${studentLimit} alunos ativos`;

// The plan being paid for, unless it is on its way out and may be taken again.
function currentPlanId({ plan, status, cancelAtPeriodEnd }: Subscription): Plan['id'] | null {
  return status === 'active' && !cancelAtPeriodEnd ? plan : null;
}

// With nothing being billed there is nothing to change from, only a plan to take.
const hasRunningPlan = ({ plan, status, cancelAtPeriodEnd }: Subscription) =>
  Boolean(plan) && status !== 'canceled' && !cancelAtPeriodEnd;

function introText(subscription: Subscription): string {
  if (!hasRunningPlan(subscription)) {
    return 'Ao assinar, o plano é cobrado e passa a valer na hora.';
  }
  return 'Ao trocar, o novo plano é cobrado na hora e substitui o atual. Nada é apagado: acima do limite, só não dá para adicionar alunos.';
}

function useCheckout() {
  return useMutation({
    mutationFn: (planId: string) =>
      unwrap(api.POST('/teacher/subscription/checkout', { body: { planId } })),
    onSuccess: ({ checkoutUrl }) => window.location.assign(checkoutUrl),
  });
}

export function PlanList({ subscription }: { subscription: Subscription }) {
  const { plans, checkoutAvailable } = subscription;
  const checkout = useCheckout();
  return (
    <section aria-labelledby="planos" className="grid gap-3">
      <h2 id="planos" className="text-title">
        Planos
      </h2>
      <p className="max-w-[65ch] text-muted-foreground">
        {checkoutAvailable ? introText(subscription) : 'O pagamento ainda não está disponível.'}
      </p>
      <FormError message={checkout.error ? errorMessage(checkout.error) : undefined} />
      {plans.map((plan) => (
        <PlanCard
          key={plan.id}
          plan={plan}
          subscription={subscription}
          pending={checkout.isPending}
          onChoose={() => checkout.mutate(plan.id)}
        />
      ))}
    </section>
  );
}

type PlanCardProps = {
  plan: Plan;
  subscription: Subscription;
  pending: boolean;
  onChoose: () => void;
};

function PlanCard({ plan, subscription, pending, onChoose }: PlanCardProps) {
  const isCurrent = currentPlanId(subscription) === plan.id;
  const isChange = hasRunningPlan(subscription) && subscription.plan !== plan.id;
  return (
    <Card role="group" aria-label={`Plano ${plan.name}`} className="items-start gap-2">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <h3 className="text-title">{plan.name}</h3>
        {isCurrent && <Badge variant="accent">Seu plano</Badge>}
      </div>
      <p>
        <span className="text-title">{formatBRL(plan.priceCents)}</span> por mês
      </p>
      <p className="font-medium">{limitText(plan)}</p>
      <p className="text-label text-muted-foreground">{featureText(plan)}</p>
      {!isCurrent && subscription.checkoutAvailable && (
        <Button
          variant={plan.id === RECOMMENDED_PLAN ? 'default' : 'outline'}
          disabled={pending}
          onClick={onChoose}
        >
          {isChange ? `Trocar para ${plan.name}` : `Assinar ${plan.name}`}
          <ArrowRightIcon aria-hidden="true" />
        </Button>
      )}
    </Card>
  );
}

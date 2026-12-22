'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightIcon } from 'lucide-react';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { ApiError, unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { teacherErrorMessage } from '@/lib/errors';

type Account = components['schemas']['PaymentAccountDto'];

const ACCOUNT_KEY = ['payment-account'];

const STATUS_LABELS: Record<NonNullable<Account['status']>, string> = {
  pending: 'Cadastro em andamento',
  active: 'Ativa',
  disabled: 'Desativada',
};

// No account yet is the form to open one, not an error.
async function fetchAccount(): Promise<Account | null> {
  try {
    return await unwrap(api.GET('/teacher/payments/account'));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}

export function PaymentAccountScreen() {
  const account = useQuery({ queryKey: ACCOUNT_KEY, queryFn: fetchAccount });
  const isUnavailable = account.data?.available === false;
  return (
    <div className="grid grid-cols-1 gap-4">
      {account.data !== undefined && !isUnavailable && (
        <p className="max-w-[65ch] text-muted-foreground">
          O aluno paga pelo link da cobrança. A TeacherHub não cobra comissão (0%); o processador de
          pagamentos cobra a tarifa dele. Quem paga pela plataforma é escolhido no contrato de cada
          aluno.
        </p>
      )}
      {account.isError && (
        <LoadError error={account.error} onRetry={() => void account.refetch()} />
      )}
      {account.isPending && <ListSkeleton label="Carregando conta de pagamentos" />}
      {account.data === null && <CreateAccountForm />}
      {isUnavailable && <Unavailable />}
      {account.data?.available && <AccountStatus account={account.data} />}
    </div>
  );
}

function Unavailable() {
  return (
    <Card className="items-start gap-2">
      <p className="text-title">Pagamento ainda indisponível</p>
      <p className="max-w-[65ch] text-muted-foreground">
        Por enquanto, receba direto do aluno e marque a cobrança como paga.
      </p>
    </Card>
  );
}

function AccountStatus({ account }: { account: Account }) {
  const { status, platformPaymentsEnabled, onboardingUrl } = account;
  return (
    <Card className="items-start gap-3">
      {status && (
        <Badge variant={status === 'disabled' ? 'destructive' : 'default'}>
          {STATUS_LABELS[status]}
        </Badge>
      )}
      <p>
        {platformPaymentsEnabled
          ? 'As cobranças pela plataforma já saem com link de pagamento.'
          : 'As cobranças ainda saem sem link de pagamento.'}
      </p>
      {onboardingUrl && (
        <Button asChild>
          <a href={onboardingUrl} target="_blank" rel="noreferrer">
            Concluir cadastro
            <ArrowRightIcon aria-hidden="true" />
          </a>
        </Button>
      )}
    </Card>
  );
}

function CreateAccountForm() {
  const [taxId, setTaxId] = React.useState('');
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/teacher/payments/account', { body: { taxId } })),
    // Kept as answered: the onboarding link only comes this once.
    onSuccess: (account) => queryClient.setQueryData(ACCOUNT_KEY, account),
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card>
      <form onSubmit={submit} className="grid gap-3">
        <FormError message={create.error ? teacherErrorMessage(create.error) : undefined} />
        <label className="grid gap-1 text-label">
          Seu CPF
          <Input
            required
            inputMode="numeric"
            autoComplete="off"
            value={taxId}
            onChange={(event) => setTaxId(event.target.value)}
          />
        </label>
        <p className="text-label text-muted-foreground">
          Vai para o processador de pagamentos. A TeacherHub não guarda o número.
        </p>
        <SubmitButton pending={create.isPending} pendingLabel="Ativando…">
          Ativar pagamentos
        </SubmitButton>
      </form>
    </Card>
  );
}

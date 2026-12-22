'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { TriangleAlertIcon } from 'lucide-react';
import { ApiError } from '@/lib/api/errors';
import type { Teacher } from '@/lib/session';

const READ_ONLY_MESSAGE =
  'Sua assinatura está cancelada. Você consulta tudo, mas não consegue alterar nada.';
const PAST_DUE_MESSAGE =
  'O pagamento da sua assinatura está atrasado. Regularize para não perder o acesso.';

const isRefusal = (error: unknown) =>
  error instanceof ApiError && error.code === 'SUBSCRIPTION_REQUIRED';

// The status may change after the page was loaded, and then the API says so by refusing a write.
function useRefusedWrite(): boolean {
  const mutations = useQueryClient().getMutationCache();
  const [isRefused, setIsRefused] = React.useState(false);
  React.useEffect(
    () =>
      mutations.subscribe(({ mutation }) => {
        if (isRefusal(mutation?.state.error)) setIsRefused(true);
      }),
    [mutations],
  );
  return isRefused;
}

export function SubscriptionBanner({ status }: { status: Teacher['subscriptionStatus'] }) {
  const isReadOnly = useRefusedWrite() || status === 'canceled';
  if (!isReadOnly && status !== 'past_due') return null;
  return (
    <div
      role="alert"
      className="mb-6 flex max-w-[720px] flex-wrap items-center gap-x-3 rounded-control border border-destructive bg-white px-4 py-2 text-label"
    >
      <TriangleAlertIcon aria-hidden="true" className="size-5 shrink-0 text-destructive" />
      <p className="min-w-0 flex-1 basis-52 py-2">
        {isReadOnly ? READ_ONLY_MESSAGE : PAST_DUE_MESSAGE}
      </p>
      <Link href="/app/assinatura" className="inline-flex min-h-11 items-center text-primary">
        Ver assinatura
      </Link>
    </div>
  );
}

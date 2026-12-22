'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { ApiError, unwrap } from '@/lib/api/errors';

async function fetchCanCollect(): Promise<boolean> {
  try {
    const account = await unwrap(api.GET('/teacher/payments/account'));
    return account.status === 'active' && account.platformPaymentsEnabled;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return false;
    throw error;
  }
}

/** Whether a charge can carry a payment link: the teacher's payment account is active. */
export function useCanCollect(): boolean {
  const query = useQuery({ queryKey: ['payment-account', 'collects'], queryFn: fetchCanCollect });
  return query.data === true;
}

export function useRefreshCharges() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['charges'] }),
      queryClient.invalidateQueries({ queryKey: ['billing'] }),
    ]);
}

export function useMarkPaid(id: string) {
  const refresh = useRefreshCharges();
  return useMutation({
    mutationFn: (paidAt: string | undefined) =>
      unwrap(
        api.POST('/teacher/charges/{id}/mark-paid', {
          params: { path: { id } },
          body: { paidAt },
        }),
      ),
    onSuccess: () => toast.success('Cobrança marcada como paga'),
    // A refusal means the list is out of date, so it reloads either way.
    onSettled: refresh,
  });
}

export function useCancelCharge(id: string) {
  const refresh = useRefreshCharges();
  return useMutation({
    mutationFn: () =>
      unwrap(api.POST('/teacher/charges/{id}/cancel', { params: { path: { id } } })),
    onSuccess: () => toast.success('Cobrança cancelada'),
    onSettled: refresh,
  });
}

'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';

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

'use client';

import { useQuery, type QueryClient } from '@tanstack/react-query';
import { refreshLessons } from '@/components/lessons/queries';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { ContractChanges } from '@/lib/contracts';

type StudentContracts = { studentId: string; enabled?: boolean };

export function useContracts({ studentId, enabled = true }: StudentContracts) {
  return useQuery({
    queryKey: ['contracts', studentId],
    enabled,
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/contracts', { params: { path: { id: studentId } } })),
  });
}

export function updateContract(id: string, body: ContractChanges) {
  return unwrap(api.PATCH('/teacher/contracts/{id}', { params: { path: { id } }, body }));
}

export const endContract = (id: string) => updateContract(id, { status: 'ended' });

export async function refreshContracts(queryClient: QueryClient, studentId: string) {
  await queryClient.invalidateQueries({ queryKey: ['contracts', studentId] });
  await refreshLessons(queryClient);
}

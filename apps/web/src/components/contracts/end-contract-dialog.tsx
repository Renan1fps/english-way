'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { Contract } from '@/lib/contracts';
import { teacherErrorMessage } from '@/lib/errors';
import { endContract, refreshContracts } from './queries';

export function EndContractDialog({ contract }: { contract: Contract }) {
  const queryClient = useQueryClient();
  const end = useMutation({
    mutationFn: () => endContract(contract.id),
    onSuccess: async () => {
      toast.success('Contrato encerrado');
      await refreshContracts(queryClient, contract.studentId);
    },
  });
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="sm" className="text-destructive">
          Encerrar contrato
        </Button>
      }
      title="Encerrar este contrato?"
      description="Ele termina hoje: as aulas de horários fixos depois de hoje saem da agenda e não há cobranças dos meses seguintes. As cobranças já criadas continuam na lista. Não dá para desfazer."
      confirmLabel="Encerrar contrato"
      pending={end.isPending}
      error={end.error ? teacherErrorMessage(end.error) : undefined}
      onConfirm={() => end.mutateAsync()}
    />
  );
}

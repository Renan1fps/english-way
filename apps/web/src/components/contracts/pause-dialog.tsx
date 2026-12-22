'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { refreshLessons } from '@/components/lessons/queries';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { Contract } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { shortDate } from '@/lib/time';

type PauseProps = { contract: Contract; currentDay: string };

function usePauses({ contract }: PauseProps) {
  const queryClient = useQueryClient();
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['contracts', contract.studentId] });
    await refreshLessons(queryClient);
  };
  const add = useMutation({
    mutationFn: (body: { fromDate: string; untilDate: string }) =>
      unwrap(
        api.POST('/teacher/contracts/{id}/pauses', {
          params: { path: { id: contract.id } },
          body,
        }),
      ),
    onSuccess: async () => {
      toast.success('Contrato pausado');
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (pauseId: string) =>
      unwrap(
        api.DELETE('/teacher/contracts/{id}/pauses/{pauseId}', {
          params: { path: { id: contract.id, pauseId } },
        }),
      ),
    onSuccess: async () => {
      toast.success('Pausa removida');
      await refresh();
    },
  });
  return { add, remove };
}

export function PauseDialog(props: PauseProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Pausas
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pausas do contrato</DialogTitle>
          <DialogDescription>
            Nas datas pausadas, não há aulas dos horários fixos.
          </DialogDescription>
        </DialogHeader>
        <PauseForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function PauseForm(props: PauseProps) {
  const { contract, currentDay } = props;
  const [fromDate, setFromDate] = React.useState('');
  const [untilDate, setUntilDate] = React.useState('');
  const { add, remove } = usePauses(props);
  const error = add.error ?? remove.error;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    add.mutate({ fromDate, untilDate });
  };
  return (
    <>
      {contract.pauses.length > 0 && (
        <ul aria-label="Pausas" className="divide-y">
          {contract.pauses.map(({ id, ...pause }) => (
            <li key={id} className="flex min-h-12 items-center justify-between gap-3">
              <span>
                {shortDate(pause.fromDate)} a {shortDate(pause.untilDate)}
              </span>
              {pause.fromDate > currentDay && (
                <Button variant="ghost" size="sm" onClick={() => remove.mutate(id)}>
                  Remover
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="grid gap-3">
        <FormError message={error ? errorMessage(error) : undefined} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-label">
            De
            <Input
              type="date"
              required
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-label">
            Até
            <Input
              type="date"
              required
              min={fromDate}
              value={untilDate}
              onChange={(e) => setUntilDate(e.target.value)}
            />
          </label>
        </div>
        <SubmitButton pending={add.isPending} pendingLabel="Pausando…">
          Pausar contrato
        </SubmitButton>
      </form>
    </>
  );
}

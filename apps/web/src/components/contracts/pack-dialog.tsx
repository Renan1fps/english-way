'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError, SubmitButton } from '@/components/form/form-parts';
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
import { priceLabel, type Contract } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { useIsOutsidePlan } from '@/components/subscription/queries';

type PackProps = { contract: Contract; currentDay: string };

export function PackDialog(props: PackProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const { type, priceCents, lessonsPerPack } = props.contract;
  const isOutsidePlan = useIsOutsidePlan('charges');
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Vender pacote
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Vender pacote</DialogTitle>
          <DialogDescription>
            {priceLabel(type, priceCents, lessonsPerPack)}. Os créditos entram na hora
            {isOutsidePlan
              ? ', sem cobrança: seu plano não inclui cobranças.'
              : ' e a cobrança é criada.'}
          </DialogDescription>
        </DialogHeader>
        <PackForm {...props} onSold={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PackForm({ contract, currentDay, onSold }: PackProps & { onSold: () => void }) {
  const [purchasedOn, setPurchasedOn] = React.useState(currentDay);
  const queryClient = useQueryClient();
  const sell = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/teacher/contracts/{id}/packs', {
          params: { path: { id: contract.id } },
          body: { purchasedOn },
        }),
      ),
    onSuccess: async () => {
      toast.success('Pacote vendido');
      onSold();
      await queryClient.invalidateQueries({ queryKey: ['credits', contract.studentId] });
    },
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    sell.mutate();
  };
  return (
    <form onSubmit={submit} className="grid gap-3">
      <FormError message={sell.error ? errorMessage(sell.error) : undefined} />
      <label className="grid gap-1 text-label">
        Data da venda
        <Input
          type="date"
          required
          value={purchasedOn}
          onChange={(e) => setPurchasedOn(e.target.value)}
        />
      </label>
      <SubmitButton pending={sell.isPending} pendingLabel="Vendendo…">
        Confirmar venda
      </SubmitButton>
    </form>
  );
}

'use client';

import * as React from 'react';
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
import type { Charge } from '@/lib/charges';
import { teacherErrorMessage } from '@/lib/errors';
import { formatBRL } from '@/lib/format';
import { toInstant, today } from '@/lib/time';
import { useMarkPaid } from './queries';

// A past payment has no time of day, and noon stays on the chosen day in any timezone.
const PAYMENT_TIME = '12:00';

type MarkPaidProps = { charge: Charge; timeZone: string };

export function MarkPaidDialog({ charge, timeZone }: MarkPaidProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Marcar como pago
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Marcar como pago</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {formatBRL(charge.amountCents)} de {charge.studentName}: {charge.description}
          </DialogDescription>
        </DialogHeader>
        <MarkPaidForm charge={charge} timeZone={timeZone} onDone={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function MarkPaidForm({ charge, timeZone, onDone }: MarkPaidProps & { onDone: () => void }) {
  const currentDay = today(timeZone);
  const [day, setDay] = React.useState(currentDay);
  const markPaid = useMarkPaid(charge.id);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    // Left out for today, so that the API records the moment itself.
    const paidAt = day === currentDay ? undefined : toInstant(day, PAYMENT_TIME, timeZone);
    markPaid.mutate(paidAt, { onSuccess: onDone });
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <FormError message={markPaid.error ? teacherErrorMessage(markPaid.error) : undefined} />
      <label className="grid gap-1 text-label">
        Data do pagamento
        <Input
          type="date"
          required
          max={currentDay}
          value={day}
          onChange={(event) => setDay(event.target.value)}
        />
      </label>
      <SubmitButton pending={markPaid.isPending} pendingLabel="Salvando…">
        Confirmar pagamento
      </SubmitButton>
    </form>
  );
}

import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatBRL, formatDate } from '@/lib/format';
import { isOpenCharge, type Charge } from '@/lib/student';
import { PixButton } from './pix-button';
import { ListCard } from './section';

const STATUS_LABELS: Record<Charge['status'], string> = {
  pending: 'Em aberto',
  overdue: 'Atrasada',
  paid: 'Paga',
  canceled: 'Cancelada',
};

type ChargeListProps = {
  charges: Charge[];
  timeZone: string;
  // The one screen-primary "Pagar" button belongs to this charge.
  primaryId?: string;
  label: string;
};

export function ChargeList({ charges, timeZone, primaryId, label }: ChargeListProps) {
  return (
    <ListCard aria-label={label}>
      {charges.map((charge) => (
        <ChargeRow
          key={charge.id}
          charge={charge}
          timeZone={timeZone}
          isPrimary={charge.id === primaryId}
        />
      ))}
    </ListCard>
  );
}

type ChargeRowProps = { charge: Charge; timeZone: string; isPrimary: boolean };

function ChargeRow({ charge, timeZone, isPrimary }: ChargeRowProps) {
  const { description, amountCents, status, dueOn, paidAt } = charge;
  return (
    <li className="grid gap-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 font-medium wrap-anywhere">{description}</span>
        <span className="ml-auto text-title">{formatBRL(amountCents)}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
        <span>
          {paidAt
            ? `Paga em ${formatDate(paidAt, timeZone)}`
            : `Vencimento em ${formatDate(dueOn, timeZone)}`}
        </span>
        <Badge variant={status === 'overdue' ? 'destructive' : 'default'}>
          {STATUS_LABELS[status]}
        </Badge>
      </div>
      {isOpenCharge(charge) && <HowToPay charge={charge} isPrimary={isPrimary} />}
    </li>
  );
}

function HowToPay({ charge, isPrimary }: { charge: Charge; isPrimary: boolean }) {
  const { paymentUrl, pixCopyPaste } = charge;
  if (!paymentUrl && !pixCopyPaste) {
    return (
      <p className="text-label text-muted-foreground">Combine o pagamento com seu professor.</p>
    );
  }
  return (
    <div className="grid gap-2">
      {paymentUrl && (
        <Button variant={isPrimary ? 'default' : 'outline'} asChild>
          <a href={paymentUrl} target="_blank" rel="noreferrer">
            Pagar
          </a>
        </Button>
      )}
      {pixCopyPaste && <PixButton code={pixCopyPaste} />}
    </div>
  );
}

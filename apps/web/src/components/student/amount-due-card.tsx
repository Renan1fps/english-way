import * as React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatBRL, formatDate } from '@/lib/format';
import { studentPath, type Charge } from '@/lib/student';

type AmountDueCardProps = {
  studentId: string;
  amountCents: number;
  charge?: Charge;
  timeZone: string;
};

export function AmountDueCard({ studentId, amountCents, charge, timeZone }: AmountDueCardProps) {
  if (amountCents <= 0) return null;
  const payments = studentPath(studentId, '/pagamentos');
  return (
    <Card aria-labelledby="amount-due" role="region">
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <h2 id="amount-due" className="text-label text-muted-foreground">
            A pagar
          </h2>
          <p className="text-screen-title wrap-anywhere">{formatBRL(amountCents)}</p>
          {charge && (
            <p className="text-label text-muted-foreground">
              Vencimento em {formatDate(charge.dueOn, timeZone)}
            </p>
          )}
        </div>
        {charge?.status === 'overdue' && <Badge variant="destructive">Atrasada</Badge>}
      </div>
      {charge?.paymentUrl ? (
        <Button asChild>
          <a href={charge.paymentUrl} target="_blank" rel="noreferrer">
            Pagar
          </a>
        </Button>
      ) : (
        <Button variant="outline" asChild>
          <Link href={payments}>Ver como pagar</Link>
        </Button>
      )}
    </Card>
  );
}

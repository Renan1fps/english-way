'use client';

import * as React from 'react';
import Link from 'next/link';
import { CopyIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ShareWhatsAppButton } from '@/components/sharing/share-whatsapp-button';
import { useIsOutsidePlan } from '@/components/subscription/queries';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CHARGE_STATUS, GATEWAY_ERROR_MESSAGES, type Charge } from '@/lib/charges';
import { teacherErrorMessage } from '@/lib/errors';
import { formatBRL, formatDate } from '@/lib/format';
import { MarkPaidDialog } from './mark-paid-dialog';
import { useCancelCharge } from './queries';

type ChargeRowProps = { charge: Charge; timeZone: string; showStudent?: boolean };

export function ChargeRow({ charge, timeZone, showStudent = true }: ChargeRowProps) {
  const { studentId, studentName, description, amountCents, status } = charge;
  const isOpen = status === 'pending' || status === 'overdue';
  return (
    <li className="grid gap-2 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <span className="grid min-w-0 flex-1 basis-40 wrap-anywhere">
          {showStudent && (
            <Link href={`/app/alunos/${studentId}?aba=Financeiro`} className="font-medium">
              {studentName}
            </Link>
          )}
          <span className={showStudent ? 'text-label text-muted-foreground' : 'font-medium'}>
            {description}
          </span>
        </span>
        <span className="ml-auto text-title">{formatBRL(amountCents)}</span>
      </div>
      <ChargeState charge={charge} timeZone={timeZone} />
      {isOpen && <ChargeActions charge={charge} timeZone={timeZone} />}
    </li>
  );
}

function ChargeState({ charge, timeZone }: { charge: Charge; timeZone: string }) {
  const { status, dueOn, paidAt, gatewayError } = charge;
  const { label, icon: Icon } = CHARGE_STATUS[status];
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <Badge variant={status === 'overdue' ? 'destructive' : 'default'}>
          <Icon aria-hidden="true" />
          {label}
        </Badge>
        <span>
          {paidAt
            ? `Paga em ${formatDate(paidAt, timeZone)}`
            : `Vencimento em ${formatDate(dueOn, timeZone)}`}
        </span>
      </div>
      {gatewayError && status !== 'paid' && status !== 'canceled' && (
        <p className="text-label text-muted-foreground">
          Sem link de pagamento: {GATEWAY_ERROR_MESSAGES[gatewayError]}
        </p>
      )}
    </>
  );
}

async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toast.success('Link copiado');
  } catch {
    toast.error(`Não foi possível copiar. Copie o link: ${url}`);
  }
}

function ChargeActions({ charge, timeZone }: { charge: Charge; timeZone: string }) {
  const { id, paymentUrl } = charge;
  const isOutsidePlan = useIsOutsidePlan('charges');
  return (
    <div className="flex flex-wrap gap-2">
      {!isOutsidePlan && <MarkPaidDialog charge={charge} timeZone={timeZone} />}
      <ShareWhatsAppButton kind="charge" id={id} size="sm" />
      {/* The quieter actions share a row, their text in line with the buttons' edge. */}
      <div className="-mx-4 flex flex-wrap">
        {paymentUrl && (
          <Button variant="ghost" size="sm" onClick={() => void copyLink(paymentUrl)}>
            <CopyIcon aria-hidden="true" />
            Copiar link
          </Button>
        )}
        <CancelChargeButton charge={charge} />
      </div>
    </div>
  );
}

function CancelChargeButton({ charge }: { charge: Charge }) {
  const cancel = useCancelCharge(charge.id);
  return (
    <ConfirmDialog
      title="Cancelar cobrança"
      description={`A cobrança de ${formatBRL(charge.amountCents)} de ${charge.studentName} deixa de ser devida.`}
      confirmLabel="Cancelar esta cobrança"
      pending={cancel.isPending}
      error={cancel.error ? teacherErrorMessage(cancel.error) : undefined}
      onConfirm={() => cancel.mutateAsync()}
      trigger={
        <Button variant="ghost" size="sm" className="text-destructive">
          Cancelar cobrança
        </Button>
      }
    />
  );
}

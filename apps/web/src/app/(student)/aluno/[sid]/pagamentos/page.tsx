import * as React from 'react';
import type { Metadata } from 'next';
import { EmptyState } from '@/components/states/states';
import { ChargeList } from '@/components/student/charge-list';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment } from '@/lib/api/student';
import { isOpenCharge, openCharges } from '@/lib/student';

export const metadata: Metadata = { title: 'Pagamentos' };

type PageProps = { params: Promise<{ sid: string }> };

export default async function PaymentsPage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const charges = await unwrap(
    client.GET('/student/enrollments/{sid}/charges', { params: { path: { sid } } }),
  );
  const open = openCharges(charges);
  const history = charges.filter((charge) => !isOpenCharge(charge));
  return (
    <div className="grid gap-4">
      <h1 className="text-screen-title">Pagamentos</h1>
      {charges.length === 0 && (
        <EmptyState message="Suas cobranças e o que já foi pago aparecem aqui." />
      )}
      {open.length > 0 && (
        <>
          <h2 className="text-title">A pagar</h2>
          <ChargeList
            label="A pagar"
            charges={open}
            timeZone={teacherTimezone}
            primaryId={open[0]?.id}
          />
        </>
      )}
      {history.length > 0 && (
        <>
          <h2 className="text-title">Histórico</h2>
          <ChargeList label="Histórico" charges={history} timeZone={teacherTimezone} />
        </>
      )}
    </div>
  );
}

import * as React from 'react';
import type { Metadata } from 'next';
import { PaymentAccountScreen } from '@/components/integrations/payment-account-screen';
import { BackLink } from '@/components/layout/back-link';

export const metadata: Metadata = { title: 'Pagamentos' };

export default function PaymentsSettingsPage() {
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app/configuracoes" label="Configurações" />
      <h1 className="text-screen-title">Pagamentos</h1>
      <PaymentAccountScreen />
    </div>
  );
}

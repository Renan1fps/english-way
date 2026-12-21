import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Pagamentos' };

export default function PaymentsPage() {
  return (
    <PlaceholderScreen
      title="Pagamentos"
      description="Suas cobranças e o que já foi pago aparecem aqui."
    />
  );
}

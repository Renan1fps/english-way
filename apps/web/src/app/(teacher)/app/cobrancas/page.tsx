import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Cobranças' };

export default function ChargesPage() {
  return (
    <PlaceholderScreen
      title="Cobranças"
      description="Suas cobranças e os pagamentos recebidos aparecem aqui."
    />
  );
}

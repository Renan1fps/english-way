import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Esqueci a senha' };

export default function ForgotPasswordPage() {
  return (
    <PlaceholderScreen
      title="Esqueci a senha"
      description="O pedido de um link para criar outra senha aparece aqui."
    />
  );
}

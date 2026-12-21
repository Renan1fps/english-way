import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Redefinir senha' };

export default function ResetPasswordPage() {
  return (
    <PlaceholderScreen
      title="Redefinir senha"
      description="A escolha da nova senha aparece aqui."
    />
  );
}

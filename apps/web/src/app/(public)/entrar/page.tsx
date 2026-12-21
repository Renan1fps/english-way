import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Entrar' };

export default function SignInPage() {
  return (
    <PlaceholderScreen title="Entrar" description="O acesso com e-mail e senha aparece aqui." />
  );
}

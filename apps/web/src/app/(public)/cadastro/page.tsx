import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Criar conta' };

export default function SignUpPage() {
  return (
    <PlaceholderScreen title="Criar conta" description="O cadastro da sua conta aparece aqui." />
  );
}

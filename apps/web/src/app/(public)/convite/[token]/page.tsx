import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Convite' };

export default function InvitePage() {
  return (
    <PlaceholderScreen
      title="Convite"
      description="O aceite do convite para a área do aluno aparece aqui."
    />
  );
}

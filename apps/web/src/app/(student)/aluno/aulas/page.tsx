import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Aulas' };

export default function StudentLessonsPage() {
  return (
    <PlaceholderScreen
      title="Aulas"
      description="Suas aulas e o resumo de cada uma aparecem aqui."
    />
  );
}

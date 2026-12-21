import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Vocabulário' };

export default function VocabularyPage() {
  return (
    <PlaceholderScreen title="Vocabulário" description="As palavras de cada aula aparecem aqui." />
  );
}

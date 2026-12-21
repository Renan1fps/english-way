import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Início' };

export default function StudentHomePage() {
  return <PlaceholderScreen title="Início" description="Sua próxima aula aparece aqui." />;
}

import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Materiais' };

export default function StudentMaterialsPage() {
  return (
    <PlaceholderScreen title="Materiais" description="Os materiais das suas aulas aparecem aqui." />
  );
}

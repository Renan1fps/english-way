import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Materiais' };

export default function MaterialsPage() {
  return (
    <PlaceholderScreen
      title="Materiais"
      description="Os arquivos e links que você compartilhar aparecem aqui."
    />
  );
}

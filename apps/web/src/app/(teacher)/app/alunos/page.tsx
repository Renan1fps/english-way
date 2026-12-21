import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Alunos' };

export default function StudentsPage() {
  return <PlaceholderScreen title="Alunos" description="Seus alunos aparecem aqui." />;
}

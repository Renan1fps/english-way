import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Agenda' };

export default function SchedulePage() {
  return <PlaceholderScreen title="Agenda" description="Suas aulas do dia aparecem aqui." />;
}

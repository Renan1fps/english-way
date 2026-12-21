import type { Metadata } from 'next';
import { PlaceholderScreen } from '@/components/layout/placeholder-screen';

export const metadata: Metadata = { title: 'Configurações' };

export default function SettingsPage() {
  return (
    <PlaceholderScreen
      title="Configurações"
      description="Seu perfil, suas regras de aula e sua disponibilidade aparecem aqui."
    />
  );
}

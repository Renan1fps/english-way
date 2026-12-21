import Link from 'next/link';
import { MessagePage } from '@/components/layout/message-page';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <MessagePage title="Página não encontrada" description="Confira o endereço ou volte ao início.">
      <Button asChild>
        <Link href="/">Voltar ao início</Link>
      </Button>
    </MessagePage>
  );
}

'use client';

import * as React from 'react';
import * as Sentry from '@sentry/nextjs';
import { MessagePage } from '@/components/layout/message-page';
import { Button } from '@/components/ui/button';

type ErrorPageProps = { error: unknown; retry: () => void };

export default function ErrorPage({ error, retry }: Readonly<ErrorPageProps>) {
  React.useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);
  return (
    <MessagePage
      title="Algo deu errado"
      description="Não foi possível abrir esta tela. Tente de novo em alguns instantes."
    >
      <Button onClick={retry}>Tentar de novo</Button>
    </MessagePage>
  );
}

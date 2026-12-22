'use client';

import * as React from 'react';
import * as Sentry from '@sentry/nextjs';
import './globals.css';

// Replaces the root layout when it is the layout itself that failed.
export default function GlobalError({ error }: Readonly<{ error: Error }>) {
  React.useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="pt-BR">
      <body className="mx-auto max-w-[400px] px-4 py-10 font-sans">
        <h1 className="text-screen-title">Algo deu errado</h1>
        <p>Recarregue a página em alguns instantes.</p>
      </body>
    </html>
  );
}

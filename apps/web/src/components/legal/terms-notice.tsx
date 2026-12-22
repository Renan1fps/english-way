import * as React from 'react';
import Link from 'next/link';

export function TermsNotice() {
  const link = 'text-primary underline underline-offset-4';
  return (
    <p className="text-label text-muted-foreground">
      Ao criar a conta, você aceita os{' '}
      <Link href="/termos" className={link}>
        Termos de uso
      </Link>{' '}
      e a{' '}
      <Link href="/privacidade" className={link}>
        Política de privacidade
      </Link>
      .
    </p>
  );
}

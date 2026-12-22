import * as React from 'react';
import type { Metadata } from 'next';
import { AuthHeading } from '@/components/auth/auth-heading';
import { VerifyEmail } from '@/components/auth/verify-email';
import { messageForCode } from '@/lib/errors';

export const metadata: Metadata = { title: 'Confirmar e-mail' };

type VerifyPageProps = { searchParams: Promise<{ token?: string }> };

export default async function VerifyEmailPage({ searchParams }: VerifyPageProps) {
  const { token } = await searchParams;
  return (
    <>
      <AuthHeading title="Confirmar e-mail" description="Falta um toque para confirmar." />
      {token ? (
        <VerifyEmail token={token} />
      ) : (
        <p role="alert" className="text-body">
          {messageForCode('TOKEN_INVALID')}
        </p>
      )}
    </>
  );
}

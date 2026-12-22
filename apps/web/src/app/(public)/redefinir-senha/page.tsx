import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_LINK_CLASS, AuthHeading } from '@/components/auth/auth-heading';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { messageForCode } from '@/lib/errors';

export const metadata: Metadata = { title: 'Nova senha' };

type ResetPageProps = { searchParams: Promise<{ token?: string }> };

export default async function ResetPasswordPage({ searchParams }: ResetPageProps) {
  const { token } = await searchParams;
  return (
    <>
      <AuthHeading
        title="Nova senha"
        description="Escolha a senha que você vai usar para entrar."
      />
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p role="alert" className="text-body">
          {messageForCode('TOKEN_INVALID')}
        </p>
      )}
      <Link href="/esqueci-senha" className={`${AUTH_LINK_CLASS} mt-4`}>
        Pedir um novo link
      </Link>
    </>
  );
}

import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_LINK_CLASS, AuthHeading } from '@/components/auth/auth-heading';
import { ResendVerification } from '@/components/auth/resend-verification';
import { VerifyEmail } from '@/components/auth/verify-email';
import { getMe } from '@/lib/api/me';
import { messageForCode } from '@/lib/errors';
import { signInPath } from '@/lib/session';

export const metadata: Metadata = { title: 'Confirmar e-mail' };

type VerifyPageProps = { searchParams: Promise<{ token?: string }> };

export default async function VerifyEmailPage({ searchParams }: VerifyPageProps) {
  const { token } = await searchParams;
  const me = await getMe();
  const newLink = <NewLink isSignedIn={Boolean(me)} />;
  return (
    <>
      <AuthHeading title="Confirmar e-mail" description="O e-mail da sua conta no TeacherHub." />
      {token ? (
        <VerifyEmail token={token} newLink={newLink} />
      ) : (
        <div className="grid gap-4">
          <p role="alert" className="text-body">
            {messageForCode('TOKEN_INVALID')}
          </p>
          {newLink}
        </div>
      )}
    </>
  );
}

// Only a signed-in person can ask for another email.
function NewLink({ isSignedIn }: { isSignedIn: boolean }) {
  if (isSignedIn) return <ResendVerification />;
  return (
    <Link href={signInPath('/app')} className={AUTH_LINK_CLASS}>
      Entrar para pedir um novo e-mail
    </Link>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { AUTH_LINK_CLASS } from '@/components/auth/auth-heading';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { FormError } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { ApiError, unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import type { InvitePreview } from '@/lib/student';
import { InvitePasswordForm, type PasswordMode } from './invite-password-form';

const STUDENT_HOME = '/aluno';

type InviteAcceptProps = { token: string; preview: InvitePreview; sessionEmail?: string };

export function InviteAccept({ token, preview, sessionEmail }: InviteAcceptProps) {
  if (sessionEmail) return <AcceptSignedIn token={token} email={sessionEmail} />;
  return <AcceptSignedOut token={token} preview={preview} />;
}

function useAccept(token: string) {
  const router = useRouter();
  return useMutation({
    mutationFn: (password?: string) =>
      unwrap(
        api.POST('/auth/invites/{token}/accept', {
          params: { path: { token } },
          body: { password },
        }),
      ),
    onSuccess: () => router.replace(STUDENT_HOME),
  });
}

function AcceptSignedIn({ token, email }: { token: string; email: string }) {
  const accept = useAccept(token);
  return (
    <div className="grid gap-4">
      <p className="wrap-anywhere">Você está na conta {email}.</p>
      <FormError message={accept.error ? errorMessage(accept.error) : undefined} />
      <Button
        disabled={accept.isPending || accept.isSuccess}
        onClick={() => accept.mutate(undefined)}
      >
        {accept.isPending ? 'Aceitando…' : 'Aceitar convite'}
      </Button>
      <div className="justify-self-start">
        <SignOutButton label="Sair e usar outra conta" redirectTo={`/convite/${token}`} />
      </div>
    </div>
  );
}

function AcceptSignedOut({ token, preview }: { token: string; preview: InvitePreview }) {
  const [hasAccount, setHasAccount] = React.useState(preview.hasAccount);
  const router = useRouter();
  const accept = useAccept(token);
  // With an account: sign in first, then accept. A failure after signing in shows the signed-in
  // screen, which names it.
  const submit = async (email: string, password: string) => {
    if (!hasAccount) {
      await accept.mutateAsync(password).catch((error: unknown) => {
        if (error instanceof ApiError && error.code === 'ACCOUNT_EXISTS_LOGIN_REQUIRED') {
          setHasAccount(true);
        }
        throw error;
      });
      return;
    }
    await unwrap(api.POST('/auth/login', { body: { email, password } }));
    await accept.mutateAsync(undefined).catch((error: unknown) => {
      router.refresh();
      throw error;
    });
  };
  const mode: PasswordMode = hasAccount ? 'sign-in' : 'create';
  return (
    <div className="grid gap-4">
      {preview.email ? (
        <InvitePasswordForm key={mode} mode={mode} email={preview.email} onSubmit={submit} />
      ) : (
        <NoEmailNotice googleEnabled={preview.googleEnabled} />
      )}
      {/* A full navigation: the API answers with a redirect to Google. */}
      {preview.googleEnabled && (
        <Button variant={preview.email ? 'outline' : 'default'} asChild>
          <a href={`/api/v1/auth/google?invite=${encodeURIComponent(token)}`}>
            Continuar com Google
          </a>
        </Button>
      )}
      {hasAccount && preview.email && (
        <Link href="/esqueci-senha" className={`${AUTH_LINK_CLASS} justify-self-start`}>
          Esqueci minha senha
        </Link>
      )}
    </div>
  );
}

// Without an email there is no password to create, so say why and what solves it.
function NoEmailNotice({ googleEnabled }: { googleEnabled: boolean }) {
  return (
    <p role="note">
      {googleEnabled
        ? 'Este convite não tem e-mail, então só dá para entrar com uma conta Google. Se você não usa o Google, peça ao seu professor para cadastrar o seu e-mail e enviar um novo convite.'
        : 'Este convite não tem e-mail, então ainda não dá para entrar. Peça ao seu professor para cadastrar o seu e-mail e enviar um novo convite.'}
    </p>
  );
}

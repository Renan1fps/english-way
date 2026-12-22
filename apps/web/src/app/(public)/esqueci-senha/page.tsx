import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_LINK_CLASS, AuthHeading } from '@/components/auth/auth-heading';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';

export const metadata: Metadata = { title: 'Esqueci minha senha' };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        title="Esqueci minha senha"
        description="Enviamos um link para você criar outra."
      />
      <ForgotPasswordForm />
      <Link href="/entrar" className={`${AUTH_LINK_CLASS} mt-4`}>
        Voltar para entrar
      </Link>
    </>
  );
}

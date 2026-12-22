import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_LINK_CLASS, AuthHeading } from '@/components/auth/auth-heading';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Entrar' };

type SignInPageProps = { searchParams: Promise<{ erro?: string }> };

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const { erro } = await searchParams;
  return (
    <>
      <AuthHeading title="Entrar" description="Acesse sua agenda e seus alunos." />
      <LoginForm errorCode={erro} />
      <p className="mt-6 text-body">
        Ainda não tem conta?{' '}
        <Link href="/cadastro" className={AUTH_LINK_CLASS}>
          Criar conta de professor
        </Link>
      </p>
    </>
  );
}

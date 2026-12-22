import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_LINK_CLASS, AuthHeading } from '@/components/auth/auth-heading';
import { LoginForm } from '@/components/auth/login-form';
import { safeNextPath } from '@/lib/session';

export const metadata: Metadata = { title: 'Entrar' };

type SignInPageProps = { searchParams: Promise<{ erro?: string; next?: string }> };

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const { erro, next } = await searchParams;
  const destination = safeNextPath(next) ?? undefined;
  // Someone on the way to the student area is not offered a teacher account.
  const isForStudent = destination?.startsWith('/aluno') ?? false;
  return (
    <>
      <AuthHeading title="Entrar" description="Entre na sua conta para continuar." />
      <LoginForm errorCode={erro} next={destination} />
      <p className="mt-6 text-body">
        É aluno e ainda não tem acesso? Peça o link de convite ao seu professor.
      </p>
      {!isForStudent && (
        <p className="mt-2 text-body">
          É professor e ainda não tem conta?{' '}
          <Link href="/cadastro" className={AUTH_LINK_CLASS}>
            Criar conta de professor
          </Link>
        </p>
      )}
    </>
  );
}

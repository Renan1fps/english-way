import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_LINK_CLASS, AuthHeading } from '@/components/auth/auth-heading';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = { title: 'Criar conta' };

export default function SignUpPage() {
  return (
    <>
      <AuthHeading title="Criar conta" description="Para professores particulares de inglês." />
      <RegisterForm />
      <p className="mt-6 text-body">
        Já tem conta?{' '}
        <Link href="/entrar" className={AUTH_LINK_CLASS}>
          Entrar
        </Link>
      </p>
    </>
  );
}

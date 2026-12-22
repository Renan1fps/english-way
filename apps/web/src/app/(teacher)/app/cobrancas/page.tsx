import * as React from 'react';
import type { Metadata } from 'next';
import { ChargesScreen } from '@/components/charges/charges-screen';
import { getTeacherTimeZone } from '@/lib/teacher';

export const metadata: Metadata = { title: 'Cobranças' };

type ChargesPageProps = { searchParams: Promise<{ aluno?: string }> };

export default async function ChargesPage({ searchParams }: ChargesPageProps) {
  const [{ aluno }, timeZone] = await Promise.all([searchParams, getTeacherTimeZone()]);
  return <ChargesScreen timeZone={timeZone} initialStudentId={aluno} />;
}

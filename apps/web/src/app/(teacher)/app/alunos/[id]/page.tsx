import * as React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/layout/back-link';
import { StudentHeader } from '@/components/students/student-header';
import { StudentTabs } from '@/components/students/student-tabs';
import { unwrap } from '@/lib/api/errors';
import { getMe } from '@/lib/api/me';
import { createServerApiClient } from '@/lib/api/server';
import { redirectToSignIn } from '@/lib/api/sign-in';

export const metadata: Metadata = { title: 'Perfil do aluno' };

const NOT_FOUND = 404;

async function getStudent(id: string) {
  const client = await createServerApiClient();
  const request = client.GET('/teacher/students/{id}', { params: { path: { id } } });
  if ((await request).response.status === NOT_FOUND) notFound();
  return unwrap(request);
}

type StudentPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
};

export default async function StudentPage({ params, searchParams }: StudentPageProps) {
  const [{ id }, { aba }] = await Promise.all([params, searchParams]);
  const me = await getMe();
  if (!me?.teacher) return redirectToSignIn();
  const student = await getStudent(id);
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app/alunos" label="Alunos" />
      <StudentHeader student={student} />
      <StudentTabs student={student} timeZone={me.teacher.timezone} initialTab={aba} />
    </div>
  );
}

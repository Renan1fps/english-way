import * as React from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { BackLink } from '@/components/layout/back-link';
import { StudentHeader } from '@/components/students/student-header';
import { StudentTabs } from '@/components/students/student-tabs';
import { unwrap } from '@/lib/api/errors';
import { getMe } from '@/lib/api/me';
import { createServerApiClient } from '@/lib/api/server';
import { SIGN_IN_PATH } from '@/lib/session';

export const metadata: Metadata = { title: 'Perfil do aluno' };

const NOT_FOUND = 404;

async function getStudent(id: string) {
  const client = await createServerApiClient();
  const request = client.GET('/teacher/students/{id}', { params: { path: { id } } });
  if ((await request).response.status === NOT_FOUND) notFound();
  return unwrap(request);
}

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  if (!me?.teacher) redirect(SIGN_IN_PATH);
  const student = await getStudent(id);
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app/alunos" label="Alunos" />
      <StudentHeader student={student} />
      <StudentTabs student={student} timeZone={me.teacher.timezone} />
    </div>
  );
}

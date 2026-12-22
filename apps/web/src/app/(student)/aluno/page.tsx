import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronRightIcon } from 'lucide-react';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { Wordmark } from '@/components/layout/wordmark';
import { Card } from '@/components/ui/card';
import { requireMe } from '@/lib/api/student';
import type { Enrollment } from '@/lib/session';
import { studentPath } from '@/lib/student';

export const metadata: Metadata = { title: 'Área do aluno' };

// With one teacher there is nothing to choose; with several, one area for each.
export default async function StudentEntryPage() {
  const { enrollments, teacher } = await requireMe();
  const [first, second] = enrollments;
  if (first && !second) redirect(studentPath(first.studentId));
  if (!first && teacher) redirect('/app');
  return (
    <div className="min-h-dvh bg-wash">
      <header className="px-4 py-5">
        <Wordmark />
      </header>
      <main className="mx-auto grid w-full max-w-[640px] gap-4 px-4 pt-4 pb-10">
        {first ? <TeacherChooser enrollments={enrollments} /> : <NoEnrollment />}
        <Link
          href="/aluno/conta"
          className="inline-flex min-h-11 items-center justify-self-start text-label text-primary underline-offset-4 hover:underline"
        >
          Sua conta e privacidade
        </Link>
        <div className="justify-self-start">
          <SignOutButton />
        </div>
      </main>
    </div>
  );
}

function TeacherChooser({ enrollments }: { enrollments: Enrollment[] }) {
  return (
    <>
      <h1 className="text-screen-title">Com qual professor?</h1>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {enrollments.map(({ studentId, teacherName }) => (
            <li key={studentId}>
              <Link
                href={studentPath(studentId)}
                className="flex min-h-16 items-center justify-between gap-3 py-3 text-title"
              >
                <span className="min-w-0 wrap-anywhere">{teacherName}</span>
                <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function NoEnrollment() {
  return (
    <>
      <h1 className="text-screen-title">Área do aluno</h1>
      <p className="max-w-[65ch] text-body text-muted-foreground">
        Sua conta ainda não está ligada a um professor. Peça o link de convite e abra-o neste
        celular.
      </p>
    </>
  );
}

import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronRightIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { getMe } from '@/lib/api/me';
import { SIGN_IN_PATH } from '@/lib/session';

export const metadata: Metadata = { title: 'Escolher professor' };

export default async function ChooseEnrollmentPage() {
  const me = await getMe();
  if (!me) redirect(SIGN_IN_PATH);
  return (
    <div className="grid gap-4">
      <h1 className="text-screen-title">Com qual professor?</h1>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {me.enrollments.map(({ studentId, teacherName }) => (
            <li key={studentId}>
              <Link
                href={`/aluno?matricula=${studentId}`}
                className="flex min-h-16 items-center justify-between gap-3 py-3 text-title"
              >
                <span className="min-w-0 break-words">{teacherName}</span>
                <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

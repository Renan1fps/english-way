import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { InstallHint } from '@/components/pwa/install-hint';
import { AmountDueCard } from '@/components/student/amount-due-card';
import { NextLessonCard } from '@/components/student/next-lesson-card';
import { LinkRow, ListCard } from '@/components/student/section';
import { Card } from '@/components/ui/card';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment, requireMe } from '@/lib/api/student';
import { formatDay } from '@/lib/format';
import { openCharges, studentPath, type Overview } from '@/lib/student';

export const metadata: Metadata = { title: 'Início' };

type PageProps = { params: Promise<{ sid: string }> };

export default async function StudentHomePage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherName, teacherTimezone } = await requireEnrollment(sid);
  const { enrollments } = await requireMe();
  const client = await createServerApiClient();
  const path = { sid };
  const [overview, charges] = await Promise.all([
    unwrap(client.GET('/student/enrollments/{sid}/overview', { params: { path } })),
    unwrap(client.GET('/student/enrollments/{sid}/charges', { params: { path } })),
  ]);
  return (
    <div className="grid gap-4">
      <header className="grid gap-1">
        <h1 className="text-screen-title">Início</h1>
        <p className="text-label text-muted-foreground wrap-anywhere">Aulas com {teacherName}</p>
        {enrollments.length > 1 && (
          <Link
            href="/aluno"
            className="inline-flex min-h-11 items-center justify-self-start text-label text-primary underline-offset-4 hover:underline"
          >
            Trocar de professor
          </Link>
        )}
      </header>
      <NextLessonCard studentId={sid} lesson={overview.nextLessons[0]} timeZone={teacherTimezone} />
      <AmountDueCard
        studentId={sid}
        amountCents={overview.amountDueCents}
        charge={openCharges(charges)[0]}
        timeZone={teacherTimezone}
      />
      <Figures studentId={sid} overview={overview} />
      <LastSummary studentId={sid} overview={overview} timeZone={teacherTimezone} />
      <InstallHint />
      <ListCard aria-label="Mais da sua área">
        <LinkRow href={studentPath(sid, '/licao')}>Lição de casa</LinkRow>
        <LinkRow href={studentPath(sid, '/progresso')}>Seu progresso</LinkRow>
        <LinkRow href={studentPath(sid, '/reposicoes')}>Reposições</LinkRow>
        <LinkRow href="/aluno/conta">Sua conta e privacidade</LinkRow>
      </ListCard>
      <div className="justify-self-start">
        <SignOutButton />
      </div>
    </div>
  );
}

function Figures({ studentId, overview }: { studentId: string; overview: Overview }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Card className="gap-1">
        <p className="text-screen-title">{overview.openMakeups}</p>
        <p className="text-label text-muted-foreground">Reposições em aberto</p>
        {overview.openMakeups > 0 && (
          <Link
            href={studentPath(studentId, '/reposicoes')}
            className="inline-flex min-h-11 items-center text-label text-primary underline-offset-4 hover:underline"
          >
            Marcar reposição
          </Link>
        )}
      </Card>
      <Card className="gap-1">
        <p className="text-screen-title">{overview.creditBalance}</p>
        <p className="text-label text-muted-foreground">Créditos de aula</p>
      </Card>
    </div>
  );
}

type LastSummaryProps = { studentId: string; overview: Overview; timeZone: string };

function LastSummary({ studentId, overview, timeZone }: LastSummaryProps) {
  const summary = overview.lastLessonSummary;
  if (!summary) return null;
  const { lessonId, startsAt, topic, homework, notesShared } = summary;
  return (
    <Card role="region" aria-labelledby="last-summary">
      <div className="grid gap-1">
        <h2 id="last-summary" className="text-title">
          Última aula
        </h2>
        <p className="text-label text-muted-foreground">{formatDay(startsAt, timeZone)}</p>
      </div>
      {topic && <p className="wrap-anywhere">{topic}</p>}
      {notesShared && <p className="wrap-anywhere text-muted-foreground">{notesShared}</p>}
      {homework && (
        <p className="wrap-anywhere">
          <span className="font-medium">Lição de casa:</span> {homework}
        </p>
      )}
      <Link
        href={studentPath(studentId, `/aulas/${lessonId}`)}
        className="inline-flex min-h-11 items-center justify-self-start text-label text-primary underline-offset-4 hover:underline"
      >
        Ver o resumo da aula
      </Link>
    </Card>
  );
}

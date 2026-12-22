import * as React from 'react';
import type { Metadata } from 'next';
import { BackLink } from '@/components/layout/back-link';
import { EmptyState } from '@/components/states/states';
import { ListCard } from '@/components/student/section';
import { VocabularyChart } from '@/components/student/vocabulary-chart';
import { Card } from '@/components/ui/card';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment } from '@/lib/api/student';
import { formatDate } from '@/lib/format';
import { studentPath, type Progress } from '@/lib/student';

export const metadata: Metadata = { title: 'Seu progresso' };

type PageProps = { params: Promise<{ sid: string }> };

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent' });

export default async function ProgressPage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const progress = await unwrap(
    client.GET('/student/enrollments/{sid}/progress', { params: { path: { sid } } }),
  );
  return (
    <div className="grid gap-4">
      <BackLink href={studentPath(sid)} label="Início" />
      <h1 className="text-screen-title">Seu progresso</h1>
      <Figures progress={progress} />
      <h2 className="mt-2 text-title">Nível</h2>
      <LevelHistory levels={progress.levelHistory} timeZone={teacherTimezone} />
      <h2 className="mt-2 text-title">Vocabulário por mês</h2>
      {progress.vocabularyByMonth.length === 0 ? (
        <EmptyState message="O gráfico aparece quando as aulas tiverem palavras novas." />
      ) : (
        <VocabularyChart months={progress.vocabularyByMonth} />
      )}
    </div>
  );
}

function Figures({ progress }: { progress: Progress }) {
  const { attendanceRate, lessonsCompleted, vocabularyCount } = progress;
  const figures = [
    [
      'Presença nos últimos 90 dias',
      attendanceRate === null ? 'Sem dados' : percent.format(attendanceRate),
    ],
    ['Aulas realizadas', String(lessonsCompleted)],
    ['Palavras no vocabulário', String(vocabularyCount)],
  ];
  return (
    <Card className="gap-0 py-0">
      <dl className="divide-y">
        {figures.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-3">
            <dt>{label}</dt>
            <dd className="text-title">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

type LevelHistoryProps = { levels: Progress['levelHistory']; timeZone: string };

function LevelHistory({ levels, timeZone }: LevelHistoryProps) {
  if (levels.length === 0) {
    return <EmptyState message="Seu nível aparece aqui depois da primeira avaliação." />;
  }
  return (
    <ListCard aria-label="Histórico de nível">
      {levels.map(({ id, cefrLevel, assessedOn }, index) => (
        <li key={id} className="flex items-baseline justify-between gap-3 py-3">
          <span className="text-title">
            {cefrLevel}
            {index === 0 && <span className="text-label text-muted-foreground"> · atual</span>}
          </span>
          <span className="text-label text-muted-foreground">
            {formatDate(assessedOn, timeZone)}
          </span>
        </li>
      ))}
    </ListCard>
  );
}

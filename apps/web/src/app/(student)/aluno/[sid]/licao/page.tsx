import * as React from 'react';
import type { Metadata } from 'next';
import { BackLink } from '@/components/layout/back-link';
import { EmptyState } from '@/components/states/states';
import { LinkRow, ListCard } from '@/components/student/section';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment } from '@/lib/api/student';
import { formatDay } from '@/lib/format';
import { studentPath } from '@/lib/student';

export const metadata: Metadata = { title: 'Lição de casa' };

type PageProps = { params: Promise<{ sid: string }> };

export default async function HomeworkPage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const homework = await unwrap(
    client.GET('/student/enrollments/{sid}/homework', { params: { path: { sid } } }),
  );
  return (
    <div className="grid gap-4">
      <BackLink href={studentPath(sid)} label="Início" />
      <h1 className="text-screen-title">Lição de casa</h1>
      {homework.length === 0 ? (
        <EmptyState message="A lição de casa de cada aula aparece aqui." />
      ) : (
        <ListCard aria-label="Lições de casa">
          {homework.map(({ lessonId, lessonStartsAt, homework: task }) => (
            <LinkRow key={lessonId} href={studentPath(sid, `/aulas/${lessonId}`)}>
              <span className="text-label text-muted-foreground">
                Aula de {formatDay(lessonStartsAt, teacherTimezone)}
              </span>
              <span className="whitespace-pre-line">{task}</span>
            </LinkRow>
          ))}
        </ListCard>
      )}
    </div>
  );
}

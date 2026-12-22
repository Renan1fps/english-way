import * as React from 'react';
import type { Metadata } from 'next';
import { VideoIcon } from 'lucide-react';
import { BackLink } from '@/components/layout/back-link';
import { CancelLesson } from '@/components/student/cancel-lesson';
import { LessonSummary } from '@/components/student/lesson-summary';
import { MaterialList } from '@/components/student/material-list';
import { EmptyState } from '@/components/states/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment, unwrapOrNotFound } from '@/lib/api/student';
import { formatDay, formatTime } from '@/lib/format';
import { hasEnded, lessonStatusLabel, studentPath, type LessonDetail } from '@/lib/student';

export const metadata: Metadata = { title: 'Aula' };

type PageProps = { params: Promise<{ sid: string; lessonId: string }> };

export default async function StudentLessonPage({ params }: PageProps) {
  const { sid, lessonId } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const lesson = await unwrapOrNotFound(
    client.GET('/student/enrollments/{sid}/lessons/{lessonId}', {
      params: { path: { sid, lessonId } },
    }),
  );
  const materials = await unwrap(
    client.GET('/student/enrollments/{sid}/materials', { params: { path: { sid } } }),
  );
  const ofLesson = materials.filter((material) => material.lessonId === lessonId);
  const day = formatDay(lesson.startsAt, teacherTimezone);
  const time = formatTime(lesson.startsAt, teacherTimezone);
  const isUpcoming = lesson.status === 'scheduled' && !hasEnded(lesson, new Date());
  return (
    <div className="grid gap-4">
      <BackLink href={studentPath(sid, '/aulas')} label="Aulas" />
      <LessonHeader lesson={lesson} day={day} time={time} />
      {isUpcoming && lesson.meetingUrl && (
        <Button asChild>
          <a href={lesson.meetingUrl} target="_blank" rel="noreferrer">
            <VideoIcon aria-hidden="true" />
            Entrar na aula
          </a>
        </Button>
      )}
      {lesson.log ? (
        <LessonSummary log={lesson.log} />
      ) : (
        lesson.status !== 'canceled' && (
          <EmptyState message="O resumo aparece aqui depois que o professor registrar a aula." />
        )
      )}
      {ofLesson.length > 0 && (
        <section aria-labelledby="materiais" className="grid gap-2">
          <h2 id="materiais" className="text-title">
            Materiais da aula
          </h2>
          <MaterialList studentId={sid} materials={ofLesson} timeZone={teacherTimezone} />
        </section>
      )}
      <CancelLesson
        studentId={sid}
        lessonId={lessonId}
        when={`${day} às ${time}`}
        isCancelable={isUpcoming}
      />
    </div>
  );
}

function LessonHeader({ lesson, day, time }: { lesson: LessonDetail; day: string; time: string }) {
  return (
    <header className="grid gap-2">
      <h1 className="text-screen-title first-letter:uppercase">
        {day} às {time}
      </h1>
      <p className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <Badge>{lessonStatusLabel(lesson.status)}</Badge>
        {lesson.isMakeup && <Badge variant="outline">Reposição</Badge>}
        {lesson.durationMin} minutos
      </p>
    </header>
  );
}

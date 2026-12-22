'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRightIcon, VideoIcon } from 'lucide-react';
import { BackLink } from '@/components/layout/back-link';
import { useLessonLog } from '@/components/lesson-log/queries';
import { MaterialsPanel } from '@/components/materials/materials-panel';
import { ShareWhatsAppButton } from '@/components/sharing/share-whatsapp-button';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { hasStarted, isLoggable, lessonHref, type Lesson } from '@/lib/lessons';
import { dayOf, longDayLabel, timeOf } from '@/lib/time';
import { CancelLessonDialog } from './cancel-lesson-dialog';
import { LessonBadges } from './lesson-badges';
import { NoShowButton } from './no-show-button';
import { useAttendance, useLesson } from './queries';
import { RescheduleSheet } from './reschedule-sheet';

type LessonScreenProps = { id: string; day?: string; timeZone: string };

export function LessonScreen({ id, day, timeZone }: LessonScreenProps) {
  const lesson = useLesson({ id, day, timeZone });
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app" label="Agenda" />
      {lesson.isError && <LoadError error={lesson.error} onRetry={() => void lesson.refetch()} />}
      {lesson.isPending && <ListSkeleton label="Carregando aula" />}
      {lesson.data === null && <LessonMissing />}
      {lesson.data && <LessonDetails lesson={lesson.data} timeZone={timeZone} />}
    </div>
  );
}

function LessonMissing() {
  return (
    <EmptyState message="Não encontramos esta aula. Abra a aula pela agenda.">
      <Button variant="outline" asChild>
        <Link href="/app">Ir para a agenda</Link>
      </Button>
    </EmptyState>
  );
}

type DetailsProps = { lesson: Lesson; timeZone: string };

function LessonDetails({ lesson, timeZone }: DetailsProps) {
  const { studentName, studentId, startsAt, durationMin, meetingUrl, status } = lesson;
  return (
    <>
      <header className="grid gap-2">
        <h1 className="text-screen-title break-words">{studentName}</h1>
        <LessonBadges {...lesson} />
      </header>
      <Card>
        <p className="text-title first-letter:uppercase">
          {longDayLabel(dayOf(startsAt, timeZone))}
        </p>
        <p>
          {timeOf(startsAt, timeZone)}, {durationMin} min
        </p>
        {meetingUrl && (
          <p className="text-label [overflow-wrap:anywhere] text-muted-foreground">{meetingUrl}</p>
        )}
        <Link
          href={`/app/alunos/${studentId}`}
          className="inline-flex min-h-11 items-center gap-1 justify-self-start text-label text-primary"
        >
          Ver perfil do aluno
          <ArrowRightIcon aria-hidden="true" className="size-5" />
        </Link>
      </Card>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {isLoggable(lesson, new Date()) && (
          <Button asChild>
            <Link href={lessonHref(lesson, timeZone, '/registro')}>
              Registrar aula
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Button>
        )}
        {meetingUrl && status === 'scheduled' && (
          <Button variant="outline" asChild>
            <a href={meetingUrl} target="_blank" rel="noreferrer">
              <VideoIcon aria-hidden="true" />
              Abrir reunião
            </a>
          </Button>
        )}
      </div>
      <LessonSharing lesson={lesson} />
      <LessonActions lesson={lesson} timeZone={timeZone} />
      <section aria-labelledby="materiais" className="grid gap-3">
        <h2 id="materiais" className="text-title">
          Materiais da aula
        </h2>
        <MaterialsPanel timeZone={timeZone} studentId={studentId} lessonId={lesson.id} />
      </section>
    </>
  );
}

// The messages the teacher can send the student about this lesson.
function LessonSharing({ lesson }: { lesson: Lesson }) {
  const { id, status, isMakeup } = lesson;
  const now = new Date();
  const log = useLessonLog(id, { enabled: isLoggable(lesson, now) });
  const isUpcoming = status === 'scheduled' && !hasStarted(lesson, now);
  if (!isUpcoming && !log.data) return null;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {log.data && (
        <ShareWhatsAppButton kind="lesson-summary" id={id}>
          Enviar resumo no WhatsApp
        </ShareWhatsAppButton>
      )}
      {isUpcoming && (
        <ShareWhatsAppButton kind="reminder" id={id}>
          Enviar lembrete no WhatsApp
        </ShareWhatsAppButton>
      )}
      {isUpcoming && isMakeup && (
        <ShareWhatsAppButton kind="makeup" id={id}>
          Confirmar reposição no WhatsApp
        </ShareWhatsAppButton>
      )}
    </div>
  );
}

function LessonActions({ lesson, timeZone }: DetailsProps) {
  const attendance = useAttendance();
  const isScheduled = lesson.status === 'scheduled';
  const isStarted = hasStarted(lesson, new Date());
  return (
    <div className="grid gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {isScheduled && isStarted && (
          <>
            <Button
              variant="outline"
              onClick={() => attendance.mutate({ id: lesson.id, status: 'completed' })}
            >
              Marcar como concluída
            </Button>
            <NoShowButton lessonId={lesson.id} label="Marcar falta" />
          </>
        )}
        {isScheduled && <RescheduleSheet lesson={lesson} timeZone={timeZone} />}
        <CancelLessonDialog lessonId={lesson.id} canCancel={isScheduled} />
      </div>
      {isScheduled && !isStarted && (
        <p className="text-label text-muted-foreground">
          Concluída e falta ficam disponíveis depois do início da aula.
        </p>
      )}
    </div>
  );
}

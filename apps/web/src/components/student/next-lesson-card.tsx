import * as React from 'react';
import Link from 'next/link';
import { VideoIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/states/states';
import { formatDay, formatTime } from '@/lib/format';
import { studentPath, type Lesson } from '@/lib/student';

type NextLessonCardProps = { studentId: string; lesson?: Lesson; timeZone: string };

// The one blue card of the screen: what matters now (DESIGN.md).
export function NextLessonCard({ studentId, lesson, timeZone }: NextLessonCardProps) {
  if (!lesson) {
    return <EmptyState message="Nenhuma aula marcada. A próxima aparece aqui." />;
  }
  return (
    <section
      data-surface="blue"
      aria-labelledby="next-lesson"
      className="grid gap-4 rounded-card bg-blue p-5 text-white"
    >
      <div className="grid gap-1">
        <h2 id="next-lesson" className="text-label text-on-blue">
          {lesson.isMakeup ? 'Próxima aula (reposição)' : 'Próxima aula'}
        </h2>
        <p className="text-title first-letter:uppercase">{formatDay(lesson.startsAt, timeZone)}</p>
        <p className="text-hero">{formatTime(lesson.startsAt, timeZone)}</p>
        <p className="text-label text-on-blue">{lesson.durationMin} minutos</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {lesson.meetingUrl && (
          <Button variant="inverse" asChild>
            <a href={lesson.meetingUrl} target="_blank" rel="noreferrer">
              <VideoIcon aria-hidden="true" />
              Entrar na aula
            </a>
          </Button>
        )}
        <Link
          href={studentPath(studentId, `/aulas/${lesson.id}`)}
          className="inline-flex min-h-11 items-center text-label underline underline-offset-4"
        >
          Detalhes e cancelamento
        </Link>
      </div>
    </section>
  );
}

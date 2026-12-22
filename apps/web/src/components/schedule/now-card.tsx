import * as React from 'react';
import Link from 'next/link';
import { ArrowRightIcon, VideoIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { lessonHref, type Lesson } from '@/lib/lessons';
import { dayLabel, dayOf, timeOf, today } from '@/lib/time';

type NowCardProps = { lesson: Lesson; timeZone: string; now: Date };

export function NowCard({ lesson, timeZone, now }: NowCardProps) {
  const { startsAt, studentName, meetingUrl } = lesson;
  const day = dayOf(startsAt, timeZone);
  const isRunning = new Date(startsAt).getTime() <= now.getTime();
  const when = day === today(timeZone, now) ? 'hoje' : dayLabel(day);
  return (
    <section
      aria-label="Próxima aula"
      data-surface="blue"
      className="grid gap-3 rounded-card bg-blue p-5 text-white"
    >
      <div className="grid gap-1">
        <h2 className="text-label text-on-blue">
          {isRunning ? 'Aula em andamento' : `Próxima aula, ${when}`}
        </h2>
        <p className="text-hero">{timeOf(startsAt, timeZone)}</p>
        <p className="text-title break-words">{studentName}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {meetingUrl && (
          <Button variant="inverse" asChild>
            <a href={meetingUrl} target="_blank" rel="noreferrer">
              <VideoIcon aria-hidden="true" />
              Abrir reunião
            </a>
          </Button>
        )}
        <Button variant={meetingUrl ? 'default' : 'inverse'} asChild>
          <Link href={lessonHref(lesson, timeZone)}>
            Ver aula
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

import * as React from 'react';
import Link from 'next/link';
import { VideoIcon } from 'lucide-react';
import { LessonBadges } from '@/components/lessons/lesson-badges';
import { Button } from '@/components/ui/button';
import { lessonHref, type Lesson } from '@/lib/lessons';
import { timeOf } from '@/lib/time';

type LessonCardProps = { lesson: Lesson; timeZone: string };

export function LessonCard({ lesson, timeZone }: LessonCardProps) {
  const { startsAt, studentName, status, meetingUrl } = lesson;
  return (
    <li className="relative grid min-w-0 content-start gap-2 rounded-card border bg-white p-3">
      {/* The link stretches over the card; the meeting button stays above it. */}
      <Link href={lessonHref(lesson, timeZone)} className="after:absolute after:inset-0">
        <span className="block text-title">{timeOf(startsAt, timeZone)}</span>
        <span className="block break-words xl:line-clamp-3" title={studentName}>
          {studentName}
        </span>
      </Link>
      <LessonBadges {...lesson} />
      {meetingUrl && status === 'scheduled' && (
        <Button variant="outline" size="sm" asChild className="relative justify-self-start">
          <a href={meetingUrl} target="_blank" rel="noreferrer">
            <VideoIcon aria-hidden="true" />
            Entrar<span className="sr-only"> na reunião de {studentName}</span>
          </a>
        </Button>
      )}
    </li>
  );
}

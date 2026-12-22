import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { formatDay, formatTime } from '@/lib/format';
import { lessonStatusLabel, studentPath, type Lesson } from '@/lib/student';
import { LinkRow } from './section';

type LessonRowProps = { studentId: string; lesson: Lesson; timeZone: string };

export function LessonRow({ studentId, lesson, timeZone }: LessonRowProps) {
  const { id, startsAt, status, isMakeup } = lesson;
  return (
    <LinkRow href={studentPath(studentId, `/aulas/${id}`)}>
      <span className="font-medium first-letter:uppercase">
        {formatDay(startsAt, timeZone)} às {formatTime(startsAt, timeZone)}
      </span>
      <span className="flex flex-wrap gap-1.5">
        <Badge variant={status === 'scheduled' ? 'accent' : 'default'}>
          {lessonStatusLabel(status)}
        </Badge>
        {isMakeup && <Badge variant="outline">Reposição</Badge>}
      </span>
    </LinkRow>
  );
}

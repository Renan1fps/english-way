import * as React from 'react';
import { RotateCcwIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { LESSON_STATUS, type Lesson } from '@/lib/lessons';

type LessonBadgesProps = Pick<Lesson, 'status' | 'isMakeup'>;

export function LessonBadges({ status, isMakeup }: LessonBadgesProps) {
  const { label, icon: Icon } = LESSON_STATUS[status];
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge variant={status === 'completed' ? 'accent' : 'outline'}>
        <Icon aria-hidden="true" />
        {label}
      </Badge>
      {isMakeup && (
        <Badge>
          <RotateCcwIcon aria-hidden="true" />
          Reposição
        </Badge>
      )}
    </span>
  );
}

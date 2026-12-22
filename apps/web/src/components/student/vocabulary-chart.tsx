import * as React from 'react';
import { Card } from '@/components/ui/card';
import { formatMonth } from '@/lib/format';
import type { Progress } from '@/lib/student';
import { cn } from '@/lib/utils';

type MonthCounts = Progress['vocabularyByMonth'];

// A bar list: the month and the count are text, so nothing depends on the bar or its color.
export function VocabularyChart({ months }: { months: MonthCounts }) {
  const most = Math.max(...months.map(({ count }) => count));
  return (
    <Card>
      <ul aria-label="Palavras novas por mês" className="grid gap-3">
        {months.map(({ month, count }, index) => (
          <li key={month} className="grid gap-1">
            <span className="flex justify-between gap-3 text-label">
              <span className="first-letter:uppercase">{formatMonth(month)}</span>
              <span>{count === 1 ? '1 palavra' : `${count} palavras`}</span>
            </span>
            <span aria-hidden="true" className="h-2 rounded-pill bg-tint">
              <span
                className={cn(
                  'block h-full rounded-pill',
                  index === months.length - 1 ? 'bg-blue' : 'bg-blue-soft',
                )}
                style={{ width: `${(count / most) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

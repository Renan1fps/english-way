import * as React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { addDays, periodLabel } from '@/lib/time';

const WEEK = 7;

type WeekSwitcherProps = {
  monday: string;
  currentMonday: string;
  onChange: (monday: string) => void;
};

export function WeekSwitcher({ monday, currentMonday, onChange }: WeekSwitcherProps) {
  return (
    <div className="flex max-w-[720px] flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label="Semana anterior"
        onClick={() => onChange(addDays(monday, -WEEK))}
      >
        <ChevronLeftIcon aria-hidden="true" />
      </Button>
      <p aria-live="polite" className="min-w-0 flex-1 text-center text-label sm:flex-none sm:px-2">
        {periodLabel(monday, addDays(monday, WEEK - 1))}
      </p>
      <Button
        variant="outline"
        size="icon"
        aria-label="Próxima semana"
        onClick={() => onChange(addDays(monday, WEEK))}
      >
        <ChevronRightIcon aria-hidden="true" />
      </Button>
      {monday !== currentMonday && (
        <Button variant="ghost" size="sm" onClick={() => onChange(currentMonday)}>
          Semana atual
        </Button>
      )}
    </div>
  );
}

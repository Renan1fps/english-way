'use client';

import * as React from 'react';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { addDays, dayKey, formatDay, formatTime } from '@/lib/format';
import type { MakeupSlot } from '@/lib/student';
import { SLOT_PERIOD_DAYS, type useSlots } from './use-slots';

type Period = { start: string; today: string; onChange: (start: string | undefined) => void };

type SlotPickerProps = {
  slots: ReturnType<typeof useSlots>;
  timeZone: string;
  period: Period;
  onChoose: (slot: MakeupSlot) => void;
};

export function SlotPicker({ slots, timeZone, period, onChoose }: SlotPickerProps) {
  return (
    <section aria-labelledby="slots-title" className="grid gap-3">
      <h2 id="slots-title" className="text-title">
        Escolha o horário
      </h2>
      <SlotResults slots={slots} timeZone={timeZone} onChoose={onChoose} />
      <div className="flex flex-wrap justify-between gap-2">
        {period.start > period.today && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => period.onChange(addDays(period.start, -SLOT_PERIOD_DAYS))}
          >
            Datas anteriores
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          onClick={() => period.onChange(addDays(period.start, SLOT_PERIOD_DAYS))}
        >
          Datas seguintes
        </Button>
      </div>
    </section>
  );
}

type SlotResultsProps = Pick<SlotPickerProps, 'slots' | 'timeZone' | 'onChoose'>;

function SlotResults({ slots, timeZone, onChoose }: SlotResultsProps) {
  const [selected, setSelected] = React.useState<string>();
  if (slots.isError) {
    return <LoadError error={slots.error} onRetry={() => void slots.refetch()} />;
  }
  if (!slots.data) return <ListSkeleton label="Carregando horários" />;
  const byDay = Map.groupBy(slots.data, (slot) => dayKey(slot.startsAt, timeZone));
  const days = [...byDay.keys()];
  if (days.length === 0) {
    return (
      <Card>
        <p className="text-muted-foreground">
          Sem horários livres nestas duas semanas. Veja as datas seguintes.
        </p>
      </Card>
    );
  }
  const day = selected && byDay.has(selected) ? selected : days[0]!;
  return (
    <>
      {/* One row that scrolls sideways, so the times stay close; the padding keeps the focus ring. */}
      <div role="group" aria-label="Dia" className="-m-1.5 flex gap-2 overflow-x-auto p-1.5">
        {days.map((option) => (
          <Button
            key={option}
            variant={option === day ? 'default' : 'outline'}
            size="sm"
            aria-pressed={option === day}
            onClick={() => setSelected(option)}
          >
            {formatDay(byDay.get(option)![0]!.startsAt, timeZone)}
          </Button>
        ))}
      </div>
      <ul aria-label="Horários livres" className="grid grid-cols-3 gap-2 min-[400px]:grid-cols-4">
        {byDay.get(day)!.map((slot) => (
          <li key={slot.startsAt} className="grid">
            <Button variant="outline" size="sm" onClick={() => onChoose(slot)}>
              {formatTime(slot.startsAt, timeZone)}
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

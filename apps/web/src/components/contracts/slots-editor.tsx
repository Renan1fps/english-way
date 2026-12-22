import * as React from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { newSlot, type SlotDraft } from '@/lib/contracts';
import { WEEKDAYS } from '@/lib/weekdays';

type SlotsEditorProps = { slots: SlotDraft[]; onChange: (slots: SlotDraft[]) => void };

export function SlotsEditor({ slots, onChange }: SlotsEditorProps) {
  const change = (index: number, changes: Partial<SlotDraft>) =>
    onChange(slots.map((slot, each) => (each === index ? { ...slot, ...changes } : slot)));
  return (
    <div className="grid gap-3">
      {slots.map((slot, index) => (
        <fieldset key={index} className="grid gap-2 rounded-control border p-3">
          <legend className="px-1 text-label">Horário {index + 1}</legend>
          <NativeSelect
            aria-label="Dia da semana"
            value={slot.weekday}
            onChange={(event) => change(index, { weekday: Number(event.target.value) })}
          >
            {WEEKDAYS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <label className="grid gap-1 text-label">
              Início
              <Input
                type="time"
                value={slot.start}
                onChange={(event) => change(index, { start: event.target.value })}
              />
            </label>
            <label className="grid gap-1 text-label">
              Minutos
              <Input
                inputMode="numeric"
                value={slot.durationMin}
                onChange={(event) => change(index, { durationMin: event.target.value })}
              />
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remover horário ${index + 1}`}
              onClick={() => onChange(slots.filter((_slot, each) => each !== index))}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="justify-self-start"
        onClick={() => onChange([...slots, newSlot()])}
      >
        <PlusIcon aria-hidden="true" />
        Adicionar horário
      </Button>
    </div>
  );
}

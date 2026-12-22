'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FormActions, FormError, SubmitButton } from '@/components/form/form-parts';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { dayProblem, newWindow, toDrafts, toWindows, type WindowDraft } from '@/lib/availability';
import { errorMessage } from '@/lib/errors';
import { WEEKDAYS } from '@/lib/weekdays';

export function AvailabilityEditor() {
  const availability = useQuery({
    queryKey: ['availability'],
    queryFn: () => unwrap(api.GET('/teacher/availability')),
    // The editor starts from this once; a refetch must not undo what is being typed.
    gcTime: 0,
  });
  if (availability.isError) {
    return <LoadError error={availability.error} onRetry={() => void availability.refetch()} />;
  }
  if (!availability.data) return <ListSkeleton label="Carregando disponibilidade" />;
  return <Editor saved={toDrafts(availability.data.windows)} />;
}

function useSaveAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (windows: WindowDraft[]) =>
      unwrap(api.PUT('/teacher/availability', { body: { windows: toWindows(windows) } })),
    onSuccess: async () => {
      toast.success('Disponibilidade salva');
      await queryClient.invalidateQueries({ queryKey: ['availability'] });
    },
  });
}

function Editor({ saved }: { saved: WindowDraft[] }) {
  const [windows, setWindows] = React.useState(() => saved);
  const [isChecked, setIsChecked] = React.useState(false);
  const save = useSaveAvailability();
  const ofDay = (weekday: number) => windows.filter((window) => window.weekday === weekday);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setIsChecked(true);
    if (WEEKDAYS.every(({ value }) => !dayProblem(ofDay(value)))) save.mutate(windows);
  };
  return (
    <form noValidate onSubmit={submit} className="grid grid-cols-1 gap-4">
      <Card className="gap-0 divide-y py-0">
        {WEEKDAYS.map(({ value, label }) => (
          <Day
            key={value}
            label={label}
            windows={ofDay(value)}
            problem={isChecked ? dayProblem(ofDay(value)) : null}
            onAdd={() => setWindows((all) => [...all, newWindow(value)])}
            onChange={(next) =>
              setWindows((all) => all.map((each) => (each.key === next.key ? next : each)))
            }
            onRemove={(key) => setWindows((all) => all.filter((each) => each.key !== key))}
          />
        ))}
      </Card>
      <FormError message={save.error ? errorMessage(save.error) : undefined} />
      <FormActions>
        <SubmitButton pending={save.isPending} pendingLabel="Salvando…">
          Salvar disponibilidade
        </SubmitButton>
      </FormActions>
    </form>
  );
}

type DayProps = {
  label: string;
  windows: WindowDraft[];
  problem: string | null;
  onAdd: () => void;
  onChange: (window: WindowDraft) => void;
  onRemove: (key: string) => void;
};

function Day({ label, windows, problem, onAdd, onChange, onRemove }: DayProps) {
  return (
    <fieldset className="min-w-0 py-3">
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-1 gap-2">
        <div className="flex items-center justify-between gap-3">
          <p aria-hidden="true" className="font-medium">
            {label}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={onAdd}>
            <PlusIcon aria-hidden="true" />
            Adicionar<span className="sr-only"> horário em {label}</span>
          </Button>
        </div>
        {windows.length === 0 && <p className="text-label text-muted-foreground">Sem horários</p>}
        {windows.map((window, index) => (
          <div key={window.key} className="flex items-center gap-2">
            <Input
              type="time"
              aria-label={`Início do horário ${index + 1}`}
              value={window.startTime}
              onChange={(event) => onChange({ ...window, startTime: event.target.value })}
            />
            <span className="text-label">às</span>
            <Input
              type="time"
              aria-label={`Fim do horário ${index + 1}`}
              value={window.endTime}
              onChange={(event) => onChange({ ...window, endTime: event.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remover horário ${index + 1} de ${label}`}
              onClick={() => onRemove(window.key)}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>
        ))}
        {problem && (
          <p role="alert" className="text-label text-destructive">
            {problem}
          </p>
        )}
      </div>
    </fieldset>
  );
}

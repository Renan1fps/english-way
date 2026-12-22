'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { SelectField, TextareaField, TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Card } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { CEFR_LEVELS, type CefrLevel } from '@/lib/students';
import { NOTE_MAX_LENGTH } from '@/lib/validation';

type LevelsPanelProps = { studentId: string; timeZone: string };

export function LevelsPanel({ studentId, timeZone }: LevelsPanelProps) {
  const levels = useQuery({
    queryKey: ['levels', studentId],
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/levels', { params: { path: { id: studentId } } })),
  });
  return (
    <div className="grid gap-6">
      <LevelForm studentId={studentId} />
      <section aria-labelledby="historico" className="grid gap-3">
        <h2 id="historico" className="text-title">
          Histórico
        </h2>
        {levels.isError && <LoadError error={levels.error} onRetry={() => void levels.refetch()} />}
        {levels.isPending && <ListSkeleton label="Carregando níveis" />}
        {levels.data?.length === 0 && (
          <EmptyState message="Cada avaliação de nível que você registrar aparece aqui." />
        )}
        {Boolean(levels.data?.length) && (
          <Card className="gap-0 py-0">
            <ol className="divide-y">
              {levels.data?.map(({ id, cefrLevel, assessedOn, note }) => (
                <li key={id} className="grid gap-1 py-3">
                  <p className="flex justify-between gap-3">
                    <span className="font-medium">{cefrLevel}</span>
                    <span className="text-label text-muted-foreground">
                      {formatDate(assessedOn, timeZone)}
                    </span>
                  </p>
                  {note && <p className="text-label break-words text-muted-foreground">{note}</p>}
                </li>
              ))}
            </ol>
          </Card>
        )}
      </section>
    </div>
  );
}

const levelSchema = z.object({
  cefrLevel: z.string().min(1, 'Escolha o nível.'),
  assessedOn: z.string().min(1, 'Informe a data.'),
  note: z.string().trim().max(NOTE_MAX_LENGTH, `Use até ${NOTE_MAX_LENGTH} caracteres.`),
});

type LevelValues = z.infer<typeof levelSchema>;

// The calendar date on this device, as YYYY-MM-DD.
const today = () => new Intl.DateTimeFormat('en-CA').format(new Date());

function LevelForm({ studentId }: { studentId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<LevelValues>({
    resolver: zodResolver(levelSchema),
    defaultValues: { cefrLevel: '', assessedOn: today(), note: '' },
  });
  const add = useMutation({
    mutationFn: ({ cefrLevel, assessedOn, note }: LevelValues) =>
      unwrap(
        api.POST('/teacher/students/{id}/levels', {
          params: { path: { id: studentId } },
          body: { cefrLevel: cefrLevel as CefrLevel, assessedOn, note: note || undefined },
        }),
      ),
    onSuccess: async () => {
      toast.success('Nível registrado');
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ['levels', studentId] });
      // The header is rendered on the server and shows the current level.
      router.refresh();
    },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => add.mutateAsync(values).catch(() => undefined))}
        className="grid gap-4"
      >
        <FormError message={add.error ? errorMessage(add.error) : undefined} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField control={form.control} name="cefrLevel" label="Nível">
            <option value="">Escolha</option>
            {CEFR_LEVELS.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </SelectField>
          <TextField control={form.control} name="assessedOn" label="Data" type="date" />
        </div>
        <TextareaField control={form.control} name="note" label="Observação (opcional)" />
        <SubmitButton
          pending={add.isPending}
          pendingLabel="Salvando…"
          className="sm:justify-self-start"
        >
          Registrar nível
        </SubmitButton>
      </form>
    </Form>
  );
}

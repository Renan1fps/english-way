'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormActions, FormError, SubmitButton } from '@/components/form/form-parts';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { errorMessage } from '@/lib/errors';
import { POLICY_FIELD_NAMES, type Policy } from '@/lib/policy';
import { OverrideField } from './override-field';

type StudentPolicy = components['schemas']['StudentPolicyDto'];
export type Override = Partial<Policy>;

export function PolicyOverride({ studentId }: { studentId: string }) {
  const path = { id: studentId };
  const defaults = useQuery({
    queryKey: ['policy'],
    queryFn: () => unwrap(api.GET('/teacher/policy')),
  });
  const student = useQuery({
    queryKey: ['policy', studentId],
    queryFn: () => unwrap(api.GET('/teacher/students/{id}/policy', { params: { path } })),
  });
  const failed = defaults.isError ? defaults : student;
  if (failed.isError) {
    return <LoadError error={failed.error} onRetry={() => void failed.refetch()} />;
  }
  if (!defaults.data || !student.data) return <ListSkeleton label="Carregando política" />;
  return <OverrideEditor studentId={studentId} defaults={defaults.data} saved={student.data} />;
}

// PUT replaces the whole override, so every field still overridden is sent. With none left, the
// override is removed.
async function saveOverride(studentId: string, override: Override) {
  const params = { path: { id: studentId } };
  if (Object.keys(override).length === 0) {
    await unwrap(api.DELETE('/teacher/students/{id}/policy', { params }));
    return;
  }
  await unwrap(api.PUT('/teacher/students/{id}/policy', { params, body: override }));
}

type EditorProps = { studentId: string; defaults: Policy; saved: StudentPolicy };

function OverrideEditor({ studentId, defaults, saved }: EditorProps) {
  const queryClient = useQueryClient();
  const [override, setOverride] = React.useState<Override>(saved.override ?? {});
  const save = useMutation({
    mutationFn: () => saveOverride(studentId, override),
    onSuccess: async () => {
      toast.success('Política do aluno salva');
      await queryClient.invalidateQueries({ queryKey: ['policy', studentId] });
    },
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p className="text-body text-muted-foreground">
        Desmarque &quot;Usar padrão&quot; para mudar uma regra só para este aluno.
      </p>
      <Card className="gap-0 divide-y py-0">
        {POLICY_FIELD_NAMES.map((field) => (
          <OverrideField
            key={field}
            field={field}
            defaultValue={defaults[field]}
            override={override}
            onChange={setOverride}
          />
        ))}
      </Card>
      <FormError message={save.error ? errorMessage(save.error) : undefined} />
      <FormActions>
        <SubmitButton pending={save.isPending} pendingLabel="Salvando…">
          Salvar política do aluno
        </SubmitButton>
      </FormActions>
      <section aria-labelledby="como-fica" className="grid gap-2">
        <h2 id="como-fica" className="text-title">
          Como está valendo hoje
        </h2>
        <ul className="grid gap-1">
          {saved.explanations.map((explanation) => (
            <li key={explanation}>{explanation}</li>
          ))}
        </ul>
      </section>
    </form>
  );
}

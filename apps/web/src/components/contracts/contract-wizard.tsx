'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { refreshLessons } from '@/components/lessons/queries';
import { Button } from '@/components/ui/button';
import { SheetFooter } from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import {
  newContractDraft,
  stepErrors,
  stepsFor,
  toContractBody,
  type ContractDraft,
  type DraftErrors,
} from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { STEPS } from './wizard-steps';

type WizardProps = { studentId: string; startsOn: string; onCreated: () => void };

function useCreateContract({ studentId, onCreated }: WizardProps) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: ContractDraft) =>
      unwrap(
        api.POST('/teacher/students/{id}/contracts', {
          params: { path: { id: studentId } },
          body: toContractBody(draft),
        }),
      ),
    onSuccess: async () => {
      toast.success('Contrato criado');
      onCreated();
      await queryClient.invalidateQueries({ queryKey: ['contracts', studentId] });
      await refreshLessons(queryClient);
    },
  });
}

export function ContractWizard(props: WizardProps) {
  const [draft, setDraft] = React.useState(() => newContractDraft(props.startsOn));
  const [index, setIndex] = React.useState(0);
  const [errors, setErrors] = React.useState<DraftErrors>({});
  const create = useCreateContract(props);
  const steps = stepsFor(draft.type);
  const step = steps[index]!;
  const { title, Step } = STEPS[step];
  const isReview = step === 'review';
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isReview) return create.mutate(draft);
    const found = stepErrors(step, draft);
    setErrors(found);
    if (Object.keys(found).length === 0) setIndex(index + 1);
  };
  const back = () => {
    setErrors({});
    create.reset();
    setIndex(index - 1);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <div className="grid gap-4 px-4">
        <div className="grid gap-1" aria-live="polite">
          <p className="text-label text-muted-foreground">
            Passo {index + 1} de {steps.length}
          </p>
          <h3 className="text-title">{title}</h3>
        </div>
        <FormError message={create.error ? errorMessage(create.error) : undefined} />
        <Step
          draft={draft}
          errors={errors}
          onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
        />
      </div>
      <SheetFooter className="sticky bottom-0 flex-row bg-popover [&>*]:flex-1">
        {index > 0 && (
          <Button type="button" variant="outline" onClick={back}>
            Voltar
          </Button>
        )}
        <SubmitButton key={step} pending={create.isPending} pendingLabel="Criando…">
          {isReview ? 'Criar contrato' : 'Continuar'}
        </SubmitButton>
      </SheetFooter>
    </form>
  );
}

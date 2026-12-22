'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { FormSheet } from '@/components/ui/form-sheet';
import { SheetFooter } from '@/components/ui/sheet';
import {
  contractChanges,
  contractDraftOf,
  stepErrors,
  stepsFor,
  type Contract,
  type ContractDraft,
  type DraftErrors,
} from '@/lib/contracts';
import { teacherErrorMessage } from '@/lib/errors';
import { refreshContracts, updateContract } from './queries';
import { STEPS } from './wizard-steps';

// The type and the review are not edited.
const editedSteps = (contract: Contract) =>
  stepsFor(contract.type).filter((step) => step !== 'type' && step !== 'review');

export function EditContractSheet({ contract }: { contract: Contract }) {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <FormSheet
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant="outline" size="sm">
          Editar contrato
        </Button>
      }
      title="Editar contrato"
      description="O novo valor vale para as próximas cobranças. As já criadas não mudam."
    >
      <EditContractForm contract={contract} onSaved={() => setIsOpen(false)} />
    </FormSheet>
  );
}

type EditFormProps = { contract: Contract; onSaved: () => void };

function useSaveContract({ contract, onSaved }: EditFormProps) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: ContractDraft) =>
      updateContract(contract.id, contractChanges(contract, draft)),
    onSuccess: async () => {
      toast.success('Contrato salvo');
      onSaved();
      await refreshContracts(queryClient, contract.studentId);
    },
  });
}

function EditContractForm(props: EditFormProps) {
  const [draft, setDraft] = React.useState(() => contractDraftOf(props.contract));
  const [errors, setErrors] = React.useState<DraftErrors>({});
  const save = useSaveContract(props);
  const steps = editedSteps(props.contract);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = Object.assign({}, ...steps.map((step) => stepErrors(step, draft)));
    setErrors(found);
    if (Object.keys(found).length === 0) save.mutate(draft);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <div className="grid gap-6 px-4">
        {steps.map((step) => {
          const { title, Step } = STEPS[step];
          return (
            <section key={step} aria-label={title} className="grid gap-4">
              <h3 className="text-title">{step === 'period' ? 'Fim e link' : title}</h3>
              <Step
                isEditing
                draft={draft}
                errors={errors}
                onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
              />
            </section>
          );
        })}
        <FormError message={save.error ? teacherErrorMessage(save.error) : undefined} />
        {Object.keys(errors).length > 0 && <FormError message="Confira os campos marcados." />}
      </div>
      <SheetFooter className="sticky bottom-0 bg-popover">
        <SubmitButton pending={save.isPending} pendingLabel="Salvando…">
          Salvar contrato
        </SubmitButton>
      </SheetFooter>
    </form>
  );
}

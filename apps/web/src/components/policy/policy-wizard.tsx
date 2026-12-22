'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormActions, FormError } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { errorMessage } from '@/lib/errors';
import type { Policy } from '@/lib/policy';
import { PolicySaved } from './policy-saved';
import { WIZARD_STEPS } from './wizard-steps';

type SavedPolicy = components['schemas']['DefaultPolicyDto'];

function toPolicy(saved: SavedPolicy): Policy {
  const { cancellationNoticeHours, lateCancelCountsAsGiven, makeupsPerMonth } = saved;
  const { makeupExpiryDays, packCreditExpiryDays } = saved;
  return {
    cancellationNoticeHours,
    lateCancelCountsAsGiven,
    makeupsPerMonth,
    makeupExpiryDays,
    packCreditExpiryDays,
  };
}

// Moves the focus to the heading of the new step, so a screen reader announces it.
function useStepFocus(step: number) {
  const heading = React.useRef<HTMLHeadingElement>(null);
  const previous = React.useRef(step);
  React.useEffect(() => {
    if (previous.current !== step) heading.current?.focus();
    previous.current = step;
  }, [step]);
  return heading;
}

export function PolicyWizard({ initial }: { initial: SavedPolicy }) {
  const queryClient = useQueryClient();
  const [policy, setPolicy] = React.useState(() => toPolicy(initial));
  const [step, setStep] = React.useState(0);
  const heading = useStepFocus(step);
  const save = useMutation({
    mutationFn: () => unwrap(api.PUT('/teacher/policy', { body: policy })),
    onSuccess: async () => {
      toast.success('Política salva');
      await queryClient.invalidateQueries({ queryKey: ['policy'] });
    },
  });
  if (save.data) return <PolicySaved explanations={save.data.explanations} />;
  const { title, Content } = WIZARD_STEPS[step]!;
  const isLast = step === WIZARD_STEPS.length - 1;
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="text-label text-muted-foreground">
          Passo {step + 1} de {WIZARD_STEPS.length}
        </p>
        <h2 ref={heading} tabIndex={-1} className="text-title">
          {title}
        </h2>
      </div>
      <Content policy={policy} onChange={setPolicy} />
      <FormError message={save.error ? errorMessage(save.error) : undefined} />
      <FormActions>
        {step > 0 && (
          <Button variant="outline" onClick={() => setStep(step - 1)}>
            Voltar
          </Button>
        )}
        {isLast ? (
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? 'Salvando…' : 'Salvar política'}
          </Button>
        ) : (
          <Button onClick={() => setStep(step + 1)}>Continuar</Button>
        )}
      </FormActions>
    </div>
  );
}

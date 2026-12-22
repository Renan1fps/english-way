'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useForm, type Control } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { FieldShell, SelectField, TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { useStudents } from '@/components/students/queries';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { FormSheet } from '@/components/ui/form-sheet';
import { SheetFooter } from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { COLLECTION_LABELS } from '@/lib/contracts';
import { unwrap } from '@/lib/api/errors';
import { teacherErrorMessage } from '@/lib/errors';
import { parseBRL } from '@/lib/money';
import { addDays, today } from '@/lib/time';
import { MoneyInput } from './money-input';
import { useCanCollect, useRefreshCharges } from './queries';

const DEFAULT_DUE_DAYS = 7;
const MAX_AMOUNT_CENTS = 100_000_000;
const MAX_DESCRIPTION_LENGTH = 200;

const chargeSchema = z.object({
  studentId: z.string().min(1, 'Escolha o aluno.'),
  amount: z.string().refine((text) => {
    const cents = parseBRL(text) ?? 0;
    return cents > 0 && cents <= MAX_AMOUNT_CENTS;
  }, 'Informe um valor entre R$ 0,01 e R$ 1.000.000,00.'),
  dueOn: z.string().min(1, 'Escolha o vencimento.'),
  description: z.string().trim().min(1, 'Diga do que é a cobrança.'),
  collectionMode: z.enum(['offline', 'platform']),
});

type ChargeValues = z.infer<typeof chargeSchema>;

type NewChargeProps = { timeZone: string; studentId?: string };

export function NewChargeSheet(props: NewChargeProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <FormSheet
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button size="sm">
          <PlusIcon aria-hidden="true" />
          Nova cobrança
        </Button>
      }
      title="Nova cobrança"
      description="Uma cobrança avulsa, fora dos contratos."
    >
      <NewChargeForm {...props} onCreated={() => setIsOpen(false)} />
    </FormSheet>
  );
}

function useCreateCharge(onCreated: () => void) {
  const refresh = useRefreshCharges();
  return useMutation({
    mutationFn: ({ amount, ...values }: ChargeValues) =>
      unwrap(
        api.POST('/teacher/charges', {
          body: { ...values, amountCents: parseBRL(amount)! },
        }),
      ),
    onSuccess: async () => {
      toast.success('Cobrança criada');
      await refresh();
      onCreated();
    },
  });
}

function NewChargeForm(props: NewChargeProps & { onCreated: () => void }) {
  const { timeZone, studentId = '', onCreated } = props;
  const form = useForm<ChargeValues>({
    resolver: zodResolver(chargeSchema),
    defaultValues: {
      ...{ studentId, amount: '', description: '', collectionMode: 'offline' as const },
      dueOn: addDays(today(timeZone), DEFAULT_DUE_DAYS),
    },
  });
  const create = useCreateCharge(onCreated);
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => create.mutateAsync(values).catch(() => undefined))}
        className="flex flex-1 flex-col"
      >
        <div className="grid gap-4 px-4">
          <FormError message={create.error ? teacherErrorMessage(create.error) : undefined} />
          <ChargeFields control={form.control} hasStudent={Boolean(props.studentId)} />
        </div>
        <SheetFooter className="sticky bottom-0 bg-popover">
          <SubmitButton pending={create.isPending} pendingLabel="Criando…">
            Criar cobrança
          </SubmitButton>
        </SheetFooter>
      </form>
    </Form>
  );
}

type ChargeFieldsProps = { control: Control<ChargeValues>; hasStudent: boolean };

function ChargeFields({ control, hasStudent }: ChargeFieldsProps) {
  const canCollect = useCanCollect();
  return (
    <>
      {!hasStudent && <StudentField control={control} />}
      <FieldShell control={control} name="amount" label="Valor (R$)">
        <MoneyInput />
      </FieldShell>
      <TextField control={control} name="dueOn" label="Vencimento" type="date" />
      <TextField
        control={control}
        name="description"
        label="Descrição"
        maxLength={MAX_DESCRIPTION_LENGTH}
        hint="O aluno vê este texto."
      />
      {canCollect && (
        <SelectField control={control} name="collectionMode" label="Forma de cobrança">
          {Object.entries(COLLECTION_LABELS).map(([mode, label]) => (
            <option key={mode} value={mode}>
              {label}
            </option>
          ))}
        </SelectField>
      )}
    </>
  );
}

function StudentField({ control }: { control: Control<ChargeValues> }) {
  const students = useStudents('active');
  return (
    <SelectField control={control} name="studentId" label="Aluno">
      <option value="">{students.isPending ? 'Carregando…' : 'Escolha'}</option>
      {students.data?.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PencilIcon } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { endContract, refreshContracts, useContracts } from '@/components/contracts/queries';
import { SelectField, TextareaField, TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { FormSheet } from '@/components/ui/form-sheet';
import { SheetFooter } from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { CONTRACT_TYPE_LABELS, type Contract } from '@/lib/contracts';
import { teacherErrorMessage } from '@/lib/errors';
import { formatPhone, STATUS_LABELS, type Student, type StudentStatus } from '@/lib/students';
import {
  GOALS_MAX_LENGTH,
  nameSchema,
  optionalCpfSchema,
  optionalEmailSchema,
  optionalPhoneSchema,
} from '@/lib/validation';

const editSchema = z.object({
  name: nameSchema,
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  taxId: optionalCpfSchema,
  status: z.string(),
  goals: z.string().trim().max(GOALS_MAX_LENGTH, `Use até ${GOALS_MAX_LENGTH} caracteres.`),
});

type EditValues = z.infer<typeof editSchema>;

export function EditStudentSheet({ student }: { student: Student }) {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <FormSheet
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant="outline">
          <PencilIcon aria-hidden="true" />
          Editar aluno
        </Button>
      }
      title="Editar aluno"
      description="Arquivar tira o aluno da sua lista de ativos."
    >
      <EditStudentForm student={student} onSaved={() => setIsOpen(false)} />
    </FormSheet>
  );
}

// The CPF comes masked, so it is only sent when a new one is typed.
function toPatch({ name, email, phone, taxId, status, goals }: EditValues) {
  return {
    name,
    email: email || null,
    phone: phone || null,
    taxId: taxId || undefined,
    status: status as StudentStatus,
    goals: goals || null,
  };
}

type EditFormProps = { student: Student; onSaved: () => void };

type StudentSave = { values: EditValues; toEnd: Contract[] };

function useUpdateStudent({ student, onSaved }: EditFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    // The contracts end first: if one fails, the student stays active and the teacher sees why.
    mutationFn: async ({ values, toEnd }: StudentSave) => {
      for (const contract of toEnd) await endContract(contract.id);
      return unwrap(
        api.PATCH('/teacher/students/{id}', {
          params: { path: { id: student.id } },
          body: toPatch(values),
        }),
      );
    },
    onSettled: () => refreshContracts(queryClient, student.id),
    onSuccess: async () => {
      toast.success('Aluno salvo');
      onSaved();
      await queryClient.invalidateQueries({ queryKey: ['students'] });
      // The profile is rendered on the server.
      router.refresh();
    },
  });
}

function EditStudentForm(props: EditFormProps) {
  const { name, email, phone, status, goals, taxId } = props.student;
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      ...{ name, status, taxId: '', email: email ?? '' },
      ...{ phone: phone ? formatPhone(phone) : '', goals: goals ?? '' },
    },
  });
  const save = useUpdateStudent(props);
  const chosenStatus = useWatch({ control: form.control, name: 'status' });
  const isArchiving = chosenStatus === 'archived';
  const contracts = useContracts({ studentId: props.student.id, enabled: isArchiving });
  const active = contracts.data?.filter((contract) => contract.status === 'active') ?? [];
  const [shouldEnd, setShouldEnd] = React.useState(true);
  const submit = (values: EditValues) => {
    const toEnd = isArchiving && shouldEnd ? active : [];
    return save.mutateAsync({ values, toEnd }).catch(() => undefined);
  };
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-1 flex-col">
        <div className="grid gap-4 px-4">
          <FormError message={save.error ? teacherErrorMessage(save.error) : undefined} />
          <TextField control={form.control} name="name" label="Nome" autoComplete="off" />
          <SelectField control={form.control} name="status" label="Situação">
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          {isArchiving && contracts.isError && (
            <FormError message="Não conseguimos conferir os contratos deste aluno. Se houver algum ativo, as cobranças continuam." />
          )}
          {isArchiving && active.length > 0 && (
            <ActiveContracts contracts={active} shouldEnd={shouldEnd} onChange={setShouldEnd} />
          )}
          <TextField control={form.control} name="email" label="E-mail (opcional)" type="email" />
          <TextField control={form.control} name="phone" label="WhatsApp (opcional)" type="tel" />
          <TextareaField control={form.control} name="goals" label="Objetivos (opcional)" />
          <TextField
            control={form.control}
            name="taxId"
            label="CPF (opcional)"
            inputMode="numeric"
            hint={taxId ? `Atual: ${taxId}. Preencha só para trocar.` : undefined}
          />
        </div>
        <SheetFooter className="sticky bottom-0 bg-popover">
          <SubmitButton
            pending={save.isPending}
            pendingLabel="Salvando…"
            disabled={save.isPending || (isArchiving && contracts.isPending)}
          >
            Salvar alterações
          </SubmitButton>
        </SheetFooter>
      </form>
    </Form>
  );
}

type ActiveContractsProps = {
  contracts: Contract[];
  shouldEnd: boolean;
  onChange: (shouldEnd: boolean) => void;
};

// Archiving alone stops nothing: the contracts keep charging and filling the agenda.
function ActiveContracts({ contracts, shouldEnd, onChange }: ActiveContractsProps) {
  const names = contracts.map(({ type }) => CONTRACT_TYPE_LABELS[type]).join(', ');
  return (
    <div role="group" aria-label="Contratos ativos" className="grid gap-2 rounded-card border p-4">
      <p className="wrap-anywhere">
        Este aluno tem contrato ativo: <span className="font-medium">{names}</span>.
      </p>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-blue"
          checked={shouldEnd}
          onChange={(event) => onChange(event.target.checked)}
        />
        Encerrar ao arquivar
      </label>
      <p className="text-label text-muted-foreground">
        {shouldEnd
          ? 'As aulas fixas depois de hoje saem da agenda e não há cobranças dos meses seguintes.'
          : 'Atenção: as cobranças e as aulas fixas continuam mesmo com o aluno arquivado.'}
      </p>
    </div>
  );
}

'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PencilIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { SelectField, TextareaField, TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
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
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="outline">
          <PencilIcon aria-hidden="true" />
          Editar aluno
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full max-w-none sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Editar aluno</SheetTitle>
          <SheetDescription>Arquivar tira o aluno da sua lista de ativos.</SheetDescription>
        </SheetHeader>
        <EditStudentForm student={student} onSaved={() => setIsOpen(false)} />
      </SheetContent>
    </Sheet>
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

function useUpdateStudent({ student, onSaved }: EditFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: EditValues) =>
      unwrap(
        api.PATCH('/teacher/students/{id}', {
          params: { path: { id: student.id } },
          body: toPatch(values),
        }),
      ),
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
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => save.mutateAsync(values).catch(() => undefined))}
        className="flex flex-1 flex-col"
      >
        <div className="grid gap-4 px-4">
          <FormError message={save.error ? errorMessage(save.error) : undefined} />
          <TextField control={form.control} name="name" label="Nome" autoComplete="off" />
          <SelectField control={form.control} name="status" label="Situação">
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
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
          <SubmitButton pending={save.isPending} pendingLabel="Salvando…">
            Salvar alterações
          </SubmitButton>
        </SheetFooter>
      </form>
    </Form>
  );
}

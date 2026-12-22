'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { SelectField, TextareaField, TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Form } from '@/components/ui/form';
import { SheetFooter } from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { CEFR_LEVELS, type CefrLevel } from '@/lib/students';
import {
  GOALS_MAX_LENGTH,
  nameSchema,
  optionalCpfSchema,
  optionalEmailSchema,
  optionalPhoneSchema,
} from '@/lib/validation';

const studentSchema = z.object({
  name: nameSchema,
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  taxId: optionalCpfSchema,
  cefrLevel: z.string(),
  goals: z.string().trim().max(GOALS_MAX_LENGTH, `Use até ${GOALS_MAX_LENGTH} caracteres.`),
});

type StudentValues = z.infer<typeof studentSchema>;

const EMPTY_STUDENT: StudentValues = {
  name: '',
  email: '',
  phone: '',
  taxId: '',
  cefrLevel: '',
  goals: '',
};

// A field left empty is not sent.
function toBody({ name, email, phone, taxId, cefrLevel, goals }: StudentValues) {
  return {
    name,
    email: email || undefined,
    phone: phone || undefined,
    taxId: taxId || undefined,
    cefrLevel: (cefrLevel || undefined) as CefrLevel | undefined,
    goals: goals || undefined,
    status: 'active' as const,
  };
}

export function StudentForm({ onCreated }: { onCreated: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<StudentValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: EMPTY_STUDENT,
  });
  const create = useMutation({
    mutationFn: (values: StudentValues) =>
      unwrap(api.POST('/teacher/students', { body: toBody(values) })),
    onSuccess: async () => {
      toast.success('Aluno criado');
      await queryClient.invalidateQueries({ queryKey: ['students'] });
      onCreated();
    },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => create.mutateAsync(values).catch(() => undefined))}
        className="flex flex-1 flex-col"
      >
        <div className="grid gap-4 px-4">
          <FormError message={create.error ? errorMessage(create.error) : undefined} />
          <TextField control={form.control} name="name" label="Nome" autoComplete="off" />
          <TextField control={form.control} name="email" label="E-mail (opcional)" type="email" />
          <TextField
            control={form.control}
            name="phone"
            label="WhatsApp (opcional)"
            type="tel"
            placeholder="(11) 98765-4321"
          />
          <SelectField control={form.control} name="cefrLevel" label="Nível (opcional)">
            <option value="">Ainda não avaliado</option>
            {CEFR_LEVELS.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </SelectField>
          <TextareaField control={form.control} name="goals" label="Objetivos (opcional)" />
          <TextField
            control={form.control}
            name="taxId"
            label="CPF (opcional)"
            inputMode="numeric"
          />
        </div>
        <SheetFooter className="sticky bottom-0 bg-popover">
          <SubmitButton pending={create.isPending} pendingLabel="Salvando…">
            Salvar aluno
          </SubmitButton>
        </SheetFooter>
      </form>
    </Form>
  );
}

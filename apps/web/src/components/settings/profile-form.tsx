'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { SelectField, TextField } from '@/components/form/fields';
import { FormActions, FormError, SubmitButton } from '@/components/form/form-parts';
import { Form } from '@/components/ui/form';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { nameSchema, optionalPhoneSchema } from '@/lib/validation';

const profileSchema = z.object({
  displayName: nameSchema,
  phone: optionalPhoneSchema,
  timezone: z.string().min(1, 'Escolha o fuso.'),
});

export type ProfileValues = z.infer<typeof profileSchema>;

type ProfileFormProps = { profile: ProfileValues; timeZones: string[] };

export function ProfileForm({ profile, timeZones }: ProfileFormProps) {
  const router = useRouter();
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: profile,
  });
  const save = useMutation({
    mutationFn: ({ phone, ...values }: ProfileValues) =>
      unwrap(api.PATCH('/teacher/profile', { body: { ...values, phone: phone || null } })),
    onSuccess: () => {
      toast.success('Perfil salvo');
      router.refresh();
    },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => save.mutateAsync(values).catch(() => undefined))}
        className="grid gap-4"
      >
        <FormError message={save.error ? errorMessage(save.error) : undefined} />
        <TextField control={form.control} name="displayName" label="Nome" autoComplete="name" />
        <TextField
          control={form.control}
          name="phone"
          label="Telefone (opcional)"
          type="tel"
          autoComplete="tel"
        />
        <SelectField
          control={form.control}
          name="timezone"
          label="Fuso horário"
          hint="As datas e os horários das aulas usam este fuso."
        >
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll('_', ' ')}
            </option>
          ))}
        </SelectField>
        <FormActions>
          <SubmitButton pending={save.isPending} pendingLabel="Salvando…">
            Salvar perfil
          </SubmitButton>
        </FormActions>
      </form>
    </Form>
  );
}

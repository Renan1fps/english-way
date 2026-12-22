'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { TermsNotice } from '@/components/legal/terms-notice';
import { Form } from '@/components/ui/form';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { emailSchema, nameSchema, newPasswordSchema, PASSWORD_MIN_LENGTH } from '@/lib/validation';

const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterForm() {
  const router = useRouter();
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const signUp = async (values: RegisterValues) => {
    try {
      await unwrap(api.POST('/auth/register', { body: values }));
      router.replace('/app');
    } catch (error) {
      form.setError('root', { message: errorMessage(error) });
    }
  };
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(signUp)} className="grid gap-4">
        <FormError message={form.formState.errors.root?.message} />
        <TextField control={form.control} name="name" label="Nome" autoComplete="name" />
        <TextField
          control={form.control}
          name="email"
          label="E-mail"
          type="email"
          autoComplete="email"
        />
        <TextField
          control={form.control}
          name="password"
          label="Senha"
          type="password"
          autoComplete="new-password"
          hint={`Pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`}
        />
        <SubmitButton pending={form.formState.isSubmitting} pendingLabel="Criando conta…">
          Criar conta
        </SubmitButton>
        <TermsNotice />
      </form>
    </Form>
  );
}

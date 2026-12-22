'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Form } from '@/components/ui/form';
import { errorMessage } from '@/lib/errors';
import { newPasswordSchema } from '@/lib/validation';

export type PasswordMode = 'create' | 'sign-in';

const MODES = {
  create: {
    schema: z.object({ password: newPasswordSchema }),
    intro: 'Crie uma senha para entrar com',
    label: 'Criar senha',
    autoComplete: 'new-password',
    action: 'Criar senha e entrar',
  },
  'sign-in': {
    schema: z.object({ password: z.string().min(1, 'Digite a senha.') }),
    intro: 'Você já tem uma conta. Entre para aceitar o convite com',
    label: 'Senha',
    autoComplete: 'current-password',
    action: 'Entrar e aceitar',
  },
} as const;

type InvitePasswordFormProps = {
  mode: PasswordMode;
  email: string;
  onSubmit: (email: string, password: string) => Promise<void>;
};

export function InvitePasswordForm({ mode, email, onSubmit }: InvitePasswordFormProps) {
  const { schema, intro, label, autoComplete, action } = MODES[mode];
  const form = useForm<{ password: string }>({
    resolver: zodResolver(schema),
    defaultValues: { password: '' },
  });
  const send = async ({ password }: { password: string }) => {
    try {
      await onSubmit(email, password);
    } catch (error) {
      form.setError('root', { message: errorMessage(error) });
    }
  };
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(send)} className="grid gap-4">
        <p className="wrap-anywhere">
          {intro} <span className="font-medium">{email}</span>.
        </p>
        <FormError message={form.formState.errors.root?.message} />
        <TextField
          control={form.control}
          name="password"
          label={label}
          type="password"
          autoComplete={autoComplete}
        />
        <SubmitButton pending={form.formState.isSubmitting} pendingLabel="Entrando…">
          {action}
        </SubmitButton>
      </form>
    </Form>
  );
}

'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Form } from '@/components/ui/form';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { homeFor, type Me } from '@/lib/session';
import { newPasswordSchema, PASSWORD_MIN_LENGTH } from '@/lib/validation';

const resetSchema = z.object({ password: newPasswordSchema });

type ResetValues = z.infer<typeof resetSchema>;

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '' },
  });
  const reset = async ({ password }: ResetValues) => {
    try {
      await unwrap(api.POST('/auth/password/reset', { body: { token, password } }));
      toast.success('Senha alterada');
      // The API signs the person in along with the new password.
      const me = (await unwrap(api.GET('/auth/me'))) as unknown as Me;
      router.replace(homeFor(me));
    } catch (error) {
      form.setError('root', { message: errorMessage(error) });
    }
  };
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(reset)} className="grid gap-4">
        <FormError message={form.formState.errors.root?.message} />
        <TextField
          control={form.control}
          name="password"
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          hint={`Pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`}
        />
        <SubmitButton pending={form.formState.isSubmitting} pendingLabel="Salvando…">
          Salvar senha
        </SubmitButton>
      </form>
    </Form>
  );
}

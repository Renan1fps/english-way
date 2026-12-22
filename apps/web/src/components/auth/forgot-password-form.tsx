'use client';

import * as React from 'react';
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
import { emailSchema } from '@/lib/validation';

const forgotSchema = z.object({ email: emailSchema });

type ForgotValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordForm() {
  const [isSent, setIsSent] = React.useState(false);
  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const send = async (values: ForgotValues) => {
    try {
      await unwrap(api.POST('/auth/password/forgot', { body: values }));
      setIsSent(true);
      toast.success('Pedido enviado');
    } catch (error) {
      form.setError('root', { message: errorMessage(error) });
    }
  };
  if (isSent) {
    // The same answer for any address: it must not tell who has an account.
    return (
      <p role="status" className="text-body">
        Se houver uma conta com esse e-mail, o link para criar uma nova senha chega em alguns
        minutos.
      </p>
    );
  }
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(send)} className="grid gap-4">
        <FormError message={form.formState.errors.root?.message} />
        <TextField
          control={form.control}
          name="email"
          label="E-mail"
          type="email"
          autoComplete="email"
        />
        <SubmitButton pending={form.formState.isSubmitting} pendingLabel="Enviando…">
          Enviar link
        </SubmitButton>
      </form>
    </Form>
  );
}

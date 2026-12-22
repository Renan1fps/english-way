'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage, messageForCode } from '@/lib/errors';
import { homeFor, safeNextPath, type Me } from '@/lib/session';
import { emailSchema } from '@/lib/validation';
import { AUTH_LINK_CLASS } from './auth-heading';

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Digite a senha.'),
});

type LoginValues = z.infer<typeof loginSchema>;

type LoginFormProps = { errorCode?: string; next?: string };

// `errorCode` is what Google sign-in puts in /entrar?erro=, and `next` is where the visitor was
// going.
export function LoginForm({ errorCode, next }: LoginFormProps) {
  const destination = safeNextPath(next);
  const google = destination ? `?next=${encodeURIComponent(destination)}` : '';
  const router = useRouter();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const signIn = async (values: LoginValues) => {
    try {
      await unwrap(api.POST('/auth/login', { body: values }));
      const me = (await unwrap(api.GET('/auth/me'))) as unknown as Me;
      router.replace(destination ?? homeFor(me));
    } catch (error) {
      form.setError('root', { message: errorMessage(error) });
    }
  };
  const rootError = form.formState.errors.root?.message;
  const failure = rootError ?? (errorCode ? messageForCode(errorCode) : undefined);
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(signIn)} className="grid gap-4">
        <FormError message={failure} />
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
          autoComplete="current-password"
        />
        <Link href="/esqueci-senha" className={`${AUTH_LINK_CLASS} justify-self-start`}>
          Esqueci minha senha
        </Link>
        <SubmitButton pending={form.formState.isSubmitting} pendingLabel="Entrando…">
          Entrar
        </SubmitButton>
        {/* A full navigation: the API answers with a redirect to Google. */}
        <Button variant="outline" asChild>
          <a href={`/api/v1/auth/google${google}`}>Entrar com Google</a>
        </Button>
      </form>
    </Form>
  );
}

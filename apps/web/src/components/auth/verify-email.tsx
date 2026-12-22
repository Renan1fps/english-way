'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';

// Confirmed by a click, not on load: the token works once, and link scanners open pages.
type VerifyEmailProps = { token: string; newLink: React.ReactNode };

export function VerifyEmail({ token, newLink }: VerifyEmailProps) {
  const verify = useMutation({
    mutationFn: () => unwrap(api.POST('/auth/email/verify', { body: { token } })),
    onSuccess: () => toast.success('E-mail confirmado'),
  });
  if (verify.isSuccess) {
    return (
      <div className="grid gap-4">
        <p role="status" className="text-body">
          Pronto, seu e-mail está confirmado.
        </p>
        <Button asChild>
          <Link href="/app">Ir para o TeacherHub</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <FormError message={verify.error ? errorMessage(verify.error) : undefined} />
      {verify.isError && newLink}
      <Button onClick={() => verify.mutate()} disabled={verify.isPending}>
        {verify.isPending ? 'Confirmando…' : 'Confirmar e-mail'}
      </Button>
    </div>
  );
}

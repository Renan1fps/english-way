'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { FormError } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';

export function ResendVerification() {
  const resend = useMutation({
    mutationFn: () => unwrap(api.POST('/auth/email/resend')),
  });
  if (resend.isSuccess) {
    return (
      <p role="status" className="text-label">
        E-mail enviado. O link vale por 48 horas.
      </p>
    );
  }
  return (
    <div className="grid shrink-0 gap-2 self-start sm:self-center">
      <FormError message={resend.error ? errorMessage(resend.error) : undefined} />
      <Button
        variant="outline"
        size="sm"
        disabled={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {resend.isPending ? 'Enviando…' : 'Reenviar e-mail'}
      </Button>
    </div>
  );
}

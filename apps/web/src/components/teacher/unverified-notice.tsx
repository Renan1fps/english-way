import * as React from 'react';
import { MailIcon } from 'lucide-react';
import { ResendVerification } from '@/components/auth/resend-verification';

export function UnverifiedNotice({ email }: { email: string }) {
  return (
    <div
      role="group"
      aria-label="E-mail não confirmado"
      className="mb-6 flex flex-col gap-2 rounded-card border bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex min-w-0 items-start gap-2 text-label wrap-anywhere">
        <MailIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        Confirme o seu e-mail: enviamos um link para {email}.
      </p>
      <ResendVerification />
    </div>
  );
}

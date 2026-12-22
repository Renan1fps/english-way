'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { LogOutIcon } from 'lucide-react';
import { FormError } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { clearLocalData } from '@/lib/local-data';
import { SIGN_IN_PATH } from '@/lib/session';

export function SignOutButton() {
  const signOut = useMutation({
    mutationFn: () => unwrap(api.POST('/auth/logout')),
    // A full load, so nothing of this account stays in memory.
    onSuccess: () => {
      clearLocalData();
      window.location.assign(SIGN_IN_PATH);
    },
  });
  return (
    <div className="grid gap-2">
      <FormError message={signOut.error ? errorMessage(signOut.error) : undefined} />
      <Button
        variant="outline"
        className="sm:justify-self-start"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <LogOutIcon aria-hidden="true" />
        Sair da conta
      </Button>
    </div>
  );
}

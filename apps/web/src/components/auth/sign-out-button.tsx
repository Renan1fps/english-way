'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { LogOutIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { clearLocalData } from '@/lib/local-data';
import { SIGN_IN_PATH } from '@/lib/session';

type SignOutButtonProps = { label?: string; redirectTo?: string };

export function SignOutButton({ label = 'Sair', redirectTo = SIGN_IN_PATH }: SignOutButtonProps) {
  const router = useRouter();
  const signOut = useMutation({
    mutationFn: () => unwrap(api.POST('/auth/logout')),
    onSuccess: () => {
      clearLocalData();
      router.replace(redirectTo);
      router.refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <Button variant="ghost" size="sm" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
      <LogOutIcon aria-hidden="true" />
      {label}
    </Button>
  );
}

'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { teacherErrorMessage } from '@/lib/errors';
import { useAttendance } from './queries';

type NoShowButtonProps = {
  lessonId: string;
  label: string;
  size?: React.ComponentProps<typeof Button>['size'];
};

// Confirmed first: a no-show can use a pack credit, and nothing in the app takes it back.
export function NoShowButton({ lessonId, label, size }: NoShowButtonProps) {
  const attendance = useAttendance();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size={size}>
          {label}
        </Button>
      }
      title="Registrar falta?"
      description="A falta pode usar um crédito do pacote ou entrar na cobrança, conforme as suas regras. Não dá para desfazer."
      confirmLabel="Confirmar falta"
      pending={attendance.isPending}
      error={attendance.error ? teacherErrorMessage(attendance.error) : undefined}
      onConfirm={() => attendance.mutateAsync({ id: lessonId, status: 'no_show' })}
    />
  );
}

'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { teacherErrorMessage } from '@/lib/errors';
import { applyStatus, refreshLessons } from './queries';

const REASON_MAX_LENGTH = 500;

function useCancelLesson(lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      unwrap(
        api.POST('/teacher/lessons/{id}/cancel', {
          params: { path: { id: lessonId } },
          body: { reason: reason.trim() || null },
        }),
      ),
    onMutate: () => applyStatus(queryClient, lessonId, 'canceled'),
    onSuccess: () => toast.success('Aula cancelada'),
    onError: (_error, _reason, context) => context?.rollback(),
    onSettled: () => refreshLessons(queryClient),
  });
}

type CancelLessonDialogProps = { lessonId: string; canCancel: boolean };

// Stays mounted after the lesson is canceled, so that the outcome can be read.
export function CancelLessonDialog({ lessonId, canCancel }: CancelLessonDialogProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const cancel = useCancelLesson(lessonId);
  const outcome = cancel.data?.outcome.message;
  const change = (open: boolean) => {
    setIsOpen(open);
    if (!open) cancel.reset();
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    cancel.mutate(reason);
  };
  return (
    <Dialog open={isOpen} onOpenChange={change}>
      {canCancel && (
        <DialogTrigger asChild>
          <Button variant="ghost" className="text-destructive">
            Cancelar aula
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{outcome ? 'Aula cancelada' : 'Cancelar aula'}</DialogTitle>
          <DialogDescription>
            {outcome ?? 'A sua política define se o aluno ganha reposição.'}
          </DialogDescription>
        </DialogHeader>
        {outcome ? (
          <DialogFooter>
            <DialogClose asChild>
              <Button>Entendi</Button>
            </DialogClose>
          </DialogFooter>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <FormError message={cancel.error ? teacherErrorMessage(cancel.error) : undefined} />
            <div className="grid gap-2">
              <Label htmlFor="motivo">Motivo (opcional)</Label>
              <Textarea
                id="motivo"
                maxLength={REASON_MAX_LENGTH}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Voltar</Button>
              </DialogClose>
              <SubmitButton
                variant="destructive"
                pending={cancel.isPending}
                pendingLabel="Cancelando…"
              >
                Cancelar esta aula
              </SubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

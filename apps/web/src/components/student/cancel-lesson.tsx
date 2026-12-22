'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { FormError } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { studentPath } from '@/lib/student';

const REASON_MAX_LENGTH = 500;

type CancelLessonProps = {
  studentId: string;
  lessonId: string;
  // "qui., 14 de jan. às 14:00", in the teacher's timezone.
  when: string;
  isCancelable: boolean;
};

// Stays mounted after the lesson is canceled, so the outcome the API sends remains on screen.
export function CancelLesson({ studentId, lessonId, when, isCancelable }: CancelLessonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const cancel = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/student/enrollments/{sid}/lessons/{lessonId}/cancel', {
          params: { path: { sid: studentId, lessonId } },
          body: { reason: reason.trim() || null },
        }),
      ),
    onSuccess: () => setIsOpen(false),
    onSettled: () => router.refresh(),
  });
  if (cancel.data) {
    return <Outcome studentId={studentId} outcome={cancel.data.outcome} />;
  }
  if (!isCancelable) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        Cancelar aula
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar a aula de {when}?</DialogTitle>
            <DialogDescription>
              Se o aviso for em cima da hora, a aula pode contar como dada e não gerar reposição,
              conforme a regra do seu professor. O resultado aparece assim que você cancelar.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="cancel-reason">Motivo (opcional)</Label>
            <Textarea
              id="cancel-reason"
              maxLength={REASON_MAX_LENGTH}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <FormError message={cancel.error ? errorMessage(cancel.error) : undefined} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Manter aula
            </Button>
            <Button
              variant="destructive"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate()}
            >
              {cancel.isPending ? 'Cancelando…' : 'Confirmar cancelamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

type OutcomeProps = {
  studentId: string;
  outcome: { message: string; makeupGranted: boolean; makeupReturned: boolean };
};

function Outcome({ studentId, outcome }: OutcomeProps) {
  return (
    <Card role="status" className="items-start">
      <p className="text-title">Aula cancelada</p>
      <p>{outcome.message}</p>
      {(outcome.makeupGranted || outcome.makeupReturned) && (
        <Button asChild>
          <Link href={studentPath(studentId, '/reposicoes')}>Marcar reposição</Link>
        </Button>
      )}
    </Card>
  );
}

'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { teacherErrorMessage } from '@/lib/errors';
import { openChatWindow } from '@/lib/open-chat';
import type { Student } from '@/lib/students';
import { emailSchema } from '@/lib/validation';

type InviteEmailDialogProps = {
  open: boolean;
  student: Student;
  // With the chat window opened by the click, to send the invite to.
  onSaved: (chat: Window | null) => void;
  onSkip: () => void;
  onClose: () => void;
};

/** Before inviting a student with no email: without one they can only sign in with Google. */
export function InviteEmailDialog({ open, onClose, ...form }: InviteEmailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cadastrar o e-mail antes?</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {form.student.name} não tem e-mail. Sem ele, não dá para criar uma senha, e a entrada
            passa a depender de uma conta Google.
          </DialogDescription>
        </DialogHeader>
        <InviteEmailForm {...form} />
      </DialogContent>
    </Dialog>
  );
}

const schema = z.object({ email: emailSchema });

type Values = z.infer<typeof schema>;

type EmailFormProps = Pick<InviteEmailDialogProps, 'student' | 'onSaved' | 'onSkip'>;

function InviteEmailForm({ student, onSaved, onSkip }: EmailFormProps) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '' } });
  const save = async ({ email }: Values) => {
    const chat = openChatWindow();
    try {
      await unwrap(
        api.PATCH('/teacher/students/{id}', {
          params: { path: { id: student.id } },
          body: { email, status: student.status },
        }),
      );
      onSaved(chat);
    } catch (error) {
      chat?.close();
      form.setError('root', { message: teacherErrorMessage(error) });
    }
  };
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(save)} className="grid gap-4">
        <FormError message={form.formState.errors.root?.message} />
        <TextField control={form.control} name="email" label="E-mail do aluno" type="email" />
        <SubmitButton pending={form.formState.isSubmitting} pendingLabel="Salvando…">
          Salvar e convidar
        </SubmitButton>
        <Button type="button" variant="outline" onClick={onSkip}>
          Convidar sem e-mail
        </Button>
      </form>
    </Form>
  );
}

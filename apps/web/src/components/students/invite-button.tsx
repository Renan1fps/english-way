'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SendIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { openChatWindow } from '@/lib/open-chat';
import type { Student } from '@/lib/students';
import { InviteDialog, type Invite } from './invite-dialog';
import { InviteEmailDialog } from './invite-email-dialog';

function useInvite(studentId: string, body?: { sendEmail: boolean }) {
  return useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/teacher/students/{id}/invite', {
          params: { path: { id: studentId } },
          ...(body && { body }),
        }),
      ),
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function InviteButton({ student }: { student: Student }) {
  const { id: studentId, email } = student;
  const [invite, setInvite] = React.useState<Invite>();
  const [isAskingEmail, setIsAskingEmail] = React.useState(false);
  const [hasEmail, setHasEmail] = React.useState(Boolean(email));
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useInvite(studentId);
  // A new invite replaces the one before, so the dialog then shows the link that was mailed.
  const mail = useInvite(studentId, { sendEmail: true });
  const sendEmail = () =>
    mail.mutate(undefined, {
      onSuccess: (created) => {
        setInvite(created);
        toast.success('Convite enviado por e-mail');
      },
    });
  // The chat window is opened by the click itself: opened later, the browser would block it.
  const send = async (chat = openChatWindow()) => {
    try {
      const created = await create.mutateAsync();
      if (chat) chat.location.href = created.whatsappUrl;
      setInvite(created);
      toast.success('Convite criado');
    } catch {
      chat?.close();
    }
  };
  const emailSaved = async (chat: Window | null) => {
    setHasEmail(true);
    setIsAskingEmail(false);
    await send(chat);
    await queryClient.invalidateQueries({ queryKey: ['students'] });
    // The profile is rendered on the server and shows the email.
    router.refresh();
  };
  const withoutEmail = () => {
    setIsAskingEmail(false);
    void send();
  };
  return (
    <>
      <Button
        onClick={() => (hasEmail ? void send() : setIsAskingEmail(true))}
        disabled={create.isPending}
      >
        <SendIcon aria-hidden="true" />
        {create.isPending ? 'Criando convite…' : 'Convidar para a área do aluno'}
      </Button>
      <InviteEmailDialog
        open={isAskingEmail}
        student={student}
        onSaved={(chat) => void emailSaved(chat)}
        onSkip={withoutEmail}
        onClose={() => setIsAskingEmail(false)}
      />
      <InviteDialog
        invite={invite}
        hasEmail={hasEmail}
        isSending={mail.isPending}
        onSendEmail={sendEmail}
        onClose={() => setInvite(undefined)}
      />
    </>
  );
}

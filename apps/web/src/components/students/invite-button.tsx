'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { CopyIcon, MailIcon, MessageCircleIcon, SendIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { errorMessage } from '@/lib/errors';
import { openChatWindow } from '@/lib/open-chat';

type Invite = components['schemas']['InviteDto'];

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

export function InviteButton({ studentId }: { studentId: string }) {
  const [invite, setInvite] = React.useState<Invite>();
  const create = useInvite(studentId);
  // A new invite replaces the one before, so the dialog then shows the link that was mailed.
  const email = useInvite(studentId, { sendEmail: true });
  const sendEmail = () =>
    email.mutate(undefined, {
      onSuccess: (created) => {
        setInvite(created);
        toast.success('Convite enviado por e-mail');
      },
    });
  const send = async () => {
    const chat = openChatWindow();
    try {
      const created = await create.mutateAsync();
      if (chat) chat.location.href = created.whatsappUrl;
      setInvite(created);
      toast.success('Convite criado');
    } catch {
      chat?.close();
    }
  };
  return (
    <>
      <Button onClick={() => void send()} disabled={create.isPending}>
        <SendIcon aria-hidden="true" />
        {create.isPending ? 'Criando convite…' : 'Convidar para a área do aluno'}
      </Button>
      <InviteDialog
        invite={invite}
        isSending={email.isPending}
        onSendEmail={sendEmail}
        onClose={() => setInvite(undefined)}
      />
    </>
  );
}

type InviteDialogProps = {
  invite?: Invite;
  isSending: boolean;
  onSendEmail: () => void;
  onClose: () => void;
};

function InviteDialog({ invite, isSending, onSendEmail, onClose }: InviteDialogProps) {
  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie.');
    }
  };
  return (
    <Dialog open={Boolean(invite)} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {invite && (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convite pronto</DialogTitle>
            <DialogDescription>
              Envie o link ao aluno. Ele vale por 14 dias e substitui convites anteriores.
            </DialogDescription>
          </DialogHeader>
          <Input
            readOnly
            aria-label="Link do convite"
            value={invite.inviteUrl}
            onFocus={(event) => event.target.select()}
          />
          <DialogFooter className="sm:flex-wrap">
            <Button variant="outline" disabled={isSending} onClick={onSendEmail}>
              <MailIcon aria-hidden="true" />
              {isSending ? 'Enviando…' : 'Enviar por e-mail'}
            </Button>
            <Button variant="outline" onClick={() => void copy(invite.inviteUrl)}>
              <CopyIcon aria-hidden="true" />
              Copiar link
            </Button>
            <Button asChild>
              <a href={invite.whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircleIcon aria-hidden="true" />
                Abrir WhatsApp
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

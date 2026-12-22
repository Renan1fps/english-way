'use client';

import * as React from 'react';
import { CopyIcon, MailIcon, MessageCircleIcon } from 'lucide-react';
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
import type { components } from '@/lib/api/schema';

export type Invite = components['schemas']['InviteDto'];

type InviteDialogProps = {
  invite?: Invite;
  hasEmail: boolean;
  isSending: boolean;
  onSendEmail: () => void;
  onClose: () => void;
};

export function InviteDialog(props: InviteDialogProps) {
  const { invite, hasEmail, isSending, onSendEmail, onClose } = props;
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
          {!hasEmail && <NoEmailWarning googleEnabled={invite.googleEnabled} />}
          <Input
            readOnly
            aria-label="Link do convite"
            value={invite.inviteUrl}
            onFocus={(event) => event.target.select()}
          />
          <DialogFooter className="sm:flex-wrap">
            {hasEmail && (
              <Button variant="outline" disabled={isSending} onClick={onSendEmail}>
                <MailIcon aria-hidden="true" />
                {isSending ? 'Enviando…' : 'Enviar por e-mail'}
              </Button>
            )}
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

function NoEmailWarning({ googleEnabled }: { googleEnabled: boolean }) {
  return (
    <p role="note" className="rounded-control bg-blue-pale px-4 py-3 text-label text-blue-hover">
      {googleEnabled
        ? 'Sem e-mail, o aluno só consegue entrar com uma conta Google. Para ele criar uma senha, cadastre o e-mail em "Editar aluno" e gere um novo convite.'
        : 'Sem e-mail, o aluno não vai conseguir entrar. Cadastre o e-mail em "Editar aluno" e gere um novo convite.'}
    </p>
  );
}

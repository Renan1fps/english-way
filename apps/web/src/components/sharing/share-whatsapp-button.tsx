'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { CopyIcon, MessageCircleIcon } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { teacherErrorMessage } from '@/lib/errors';
import { openChatWindow } from '@/lib/open-chat';

type Share = components['schemas']['ShareDto'];

const SHARE_REQUESTS = {
  'lesson-summary': (id: string) =>
    api.GET('/teacher/share/lesson-summary/{lessonId}', { params: { path: { lessonId: id } } }),
  charge: (id: string) =>
    api.GET('/teacher/share/charge/{chargeId}', { params: { path: { chargeId: id } } }),
  reminder: (id: string) =>
    api.GET('/teacher/share/reminder/{lessonId}', { params: { path: { lessonId: id } } }),
  makeup: (id: string) =>
    api.GET('/teacher/share/makeup/{lessonId}', { params: { path: { lessonId: id } } }),
};

type ShareWhatsAppButtonProps = Omit<React.ComponentProps<typeof Button>, 'id' | 'onClick'> & {
  kind: keyof typeof SHARE_REQUESTS;
  id: string;
};

/** Opens WhatsApp with the message ready, or shows it to be copied when the window is blocked. */
export function ShareWhatsAppButton({ kind, id, children, ...props }: ShareWhatsAppButtonProps) {
  const [blocked, setBlocked] = React.useState<Share>();
  const share = useMutation({
    mutationFn: () => unwrap(SHARE_REQUESTS[kind](id)),
    onError: (error) => toast.error(teacherErrorMessage(error)),
  });
  const send = async () => {
    const chat = openChatWindow();
    try {
      const message = await share.mutateAsync();
      if (chat) chat.location.href = message.whatsappUrl;
      else setBlocked(message);
    } catch {
      chat?.close();
    }
  };
  return (
    <>
      <Button variant="outline" {...props} disabled={share.isPending} onClick={() => void send()}>
        <MessageCircleIcon aria-hidden="true" />
        {share.isPending ? 'Preparando…' : (children ?? 'Enviar no WhatsApp')}
      </Button>
      <MessageDialog share={blocked} onClose={() => setBlocked(undefined)} />
    </>
  );
}

function MessageDialog({ share, onClose }: { share?: Share; onClose: () => void }) {
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Mensagem copiada');
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto e copie.');
    }
  };
  return (
    <Dialog open={Boolean(share)} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {share && (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mensagem pronta</DialogTitle>
            <DialogDescription>
              O navegador não abriu o WhatsApp. Copie a mensagem ou abra por aqui.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            readOnly
            rows={6}
            aria-label="Mensagem"
            value={share.text}
            onFocus={(event) => event.target.select()}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => void copy(share.text)}>
              <CopyIcon aria-hidden="true" />
              Copiar texto
            </Button>
            <Button asChild>
              <a href={share.whatsappUrl} target="_blank" rel="noreferrer">
                Abrir WhatsApp
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

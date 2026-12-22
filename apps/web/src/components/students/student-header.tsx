import * as React from 'react';
import { MessageCircleIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatPhone, STATUS_LABELS, whatsappHref, type Student } from '@/lib/students';
import { EditStudentSheet } from './edit-student-sheet';
import { InviteButton } from './invite-button';

export function StudentHeader({ student }: { student: Student }) {
  const { id, name, cefrLevel, status, goals, phone, email } = student;
  const contact = [phone && formatPhone(phone), email].filter(Boolean).join(' · ');
  return (
    <header className="grid grid-cols-1 gap-3">
      <h1 className="text-screen-title break-words">{name}</h1>
      <div className="flex flex-wrap gap-2">
        <Badge variant="accent">{cefrLevel ? `Nível ${cefrLevel}` : 'Sem nível'}</Badge>
        <Badge variant="outline">{STATUS_LABELS[status]}</Badge>
      </div>
      {goals && <p className="max-w-[65ch] break-words">{goals}</p>}
      <p className="text-label [overflow-wrap:anywhere] text-muted-foreground">
        {contact || 'Sem telefone nem e-mail'}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <InviteButton studentId={id} />
        <EditStudentSheet student={student} />
        {phone && (
          <Button variant="outline" asChild>
            <a href={whatsappHref(phone)} target="_blank" rel="noreferrer">
              <MessageCircleIcon aria-hidden="true" />
              Abrir no WhatsApp
            </a>
          </Button>
        )}
      </div>
    </header>
  );
}

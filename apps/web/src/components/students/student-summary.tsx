import * as React from 'react';
import { Card } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { formatPhone, type Student } from '@/lib/students';

type StudentSummaryProps = { student: Student; timeZone: string };

export function StudentSummary({ student, timeZone }: StudentSummaryProps) {
  const { email, phone, taxId, cefrLevel, goals, createdAt } = student;
  const fields = [
    ['E-mail', email],
    ['WhatsApp', phone && formatPhone(phone)],
    ['CPF', taxId],
    ['Nível', cefrLevel],
    ['Objetivos', goals],
    ['Aluno desde', formatDate(createdAt, timeZone)],
  ];
  return (
    <Card>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label} className="grid min-w-0 gap-1">
            <dt className="text-label text-muted-foreground">{label}</dt>
            <dd className="[overflow-wrap:anywhere]">{value || 'Não informado'}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

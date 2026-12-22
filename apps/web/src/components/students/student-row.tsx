import * as React from 'react';
import Link from 'next/link';
import { formatPhone, initials, STATUS_LABELS, type Student } from '@/lib/students';

export function StudentRow({ student }: { student: Student }) {
  const { id, name, cefrLevel, email, phone, status } = student;
  const contact = phone ? formatPhone(phone) : email;
  const detail = [cefrLevel ? `Nível ${cefrLevel}` : 'Sem nível', contact].filter(Boolean);
  return (
    <li>
      <Link href={`/app/alunos/${id}`} className="flex min-h-16 items-center gap-3 py-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-pill bg-tint text-label"
        >
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{name}</span>
          <span className="block truncate text-label text-muted-foreground">
            {detail.join(' · ')}
          </span>
        </span>
        <span className="shrink-0 text-label text-muted-foreground">{STATUS_LABELS[status]}</span>
      </Link>
    </li>
  );
}

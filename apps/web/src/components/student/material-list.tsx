import * as React from 'react';
import { ExternalLinkIcon, FileTextIcon, LinkIcon } from 'lucide-react';
import { formatDate } from '@/lib/format';
import type { Material } from '@/lib/student';
import { API_BASE_PATH } from '@/lib/api/client';
import { ListCard } from './section';

type MaterialListProps = { studentId: string; materials: Material[]; timeZone: string };

// Opening goes through the API, which checks access and redirects to the file or the link.
export function MaterialList({ studentId, materials, timeZone }: MaterialListProps) {
  return (
    <ListCard aria-label="Materiais">
      {materials.map(({ id, kind, title, createdAt }) => {
        const Icon = kind === 'link' ? LinkIcon : FileTextIcon;
        return (
          <li key={id}>
            <a
              href={`${API_BASE_PATH}/student/enrollments/${studentId}/materials/${id}/download`}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-16 items-center gap-3 py-3"
            >
              <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              <span className="grid min-w-0 flex-1 wrap-anywhere">
                <span className="font-medium">{title}</span>
                <span className="text-label text-muted-foreground">
                  {kind === 'link' ? 'Link' : 'Arquivo'} de {formatDate(createdAt, timeZone)}
                </span>
              </span>
              <ExternalLinkIcon aria-hidden="true" className="size-5 shrink-0" />
              <span className="sr-only">(abre em outra aba)</span>
            </a>
          </li>
        );
      })}
    </ListCard>
  );
}

'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLinkIcon, FileTextIcon, LinkIcon } from 'lucide-react';
import { useStudents } from '@/components/students/queries';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { api, API_BASE_PATH } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { teacherErrorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { formatSize, type Material } from '@/lib/materials';
import { AddMaterialSheet } from './add-material-sheet';
import { useDeleteMaterial } from './queries';

type MaterialsPanelProps = { timeZone: string; studentId?: string };

/** Every material of the teacher, or those of one student. */
export function MaterialsPanel({ timeZone, studentId }: MaterialsPanelProps) {
  const materials = useQuery({
    queryKey: ['materials', { studentId }],
    queryFn: () => unwrap(api.GET('/teacher/materials', { params: { query: { studentId } } })),
  });
  const students = useStudents();
  const names = new Map(students.data?.map(({ id, name }) => [id, name]));
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap gap-2">
        <AddMaterialSheet kind="file" timeZone={timeZone} studentId={studentId} />
        <AddMaterialSheet kind="link" timeZone={timeZone} studentId={studentId} />
      </div>
      {materials.isError && (
        <LoadError error={materials.error} onRetry={() => void materials.refetch()} />
      )}
      {materials.isPending && <ListSkeleton label="Carregando materiais" />}
      {materials.data?.length === 0 && (
        <EmptyState message="Os arquivos e links que você compartilhar aparecem aqui." />
      )}
      {Boolean(materials.data?.length) && (
        <Card className="gap-0 py-0">
          <ul aria-label="Materiais" className="divide-y">
            {materials.data?.map((material) => (
              <MaterialRow
                key={material.id}
                material={material}
                timeZone={timeZone}
                owner={studentId ? undefined : names.get(material.studentId ?? '')}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

type MaterialRowProps = { material: Material; timeZone: string; owner?: string };

function MaterialRow({ material, timeZone, owner }: MaterialRowProps) {
  const { id, kind, title, sizeBytes, createdAt } = material;
  const Icon = kind === 'link' ? LinkIcon : FileTextIcon;
  const details = [
    owner,
    kind === 'link' ? 'Link' : 'Arquivo',
    sizeBytes ? formatSize(sizeBytes) : null,
    formatDate(createdAt, timeZone),
  ];
  return (
    <li className="grid gap-2 py-4">
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <span className="grid min-w-0 wrap-anywhere">
          <span className="font-medium">{title}</span>
          <span className="text-label text-muted-foreground">
            {details.filter(Boolean).join(' · ')}
          </span>
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild>
          <a
            href={`${API_BASE_PATH}/teacher/materials/${id}/download`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLinkIcon aria-hidden="true" />
            Abrir
          </a>
        </Button>
        <DeleteMaterial material={material} />
      </div>
    </li>
  );
}

function DeleteMaterial({ material }: { material: Material }) {
  const remove = useDeleteMaterial(material.id);
  return (
    <ConfirmDialog
      title="Excluir material"
      description={`"${material.title}" sai da sua lista e da área do aluno. Não dá para desfazer.`}
      confirmLabel="Excluir material"
      pending={remove.isPending}
      error={remove.error ? teacherErrorMessage(remove.error) : undefined}
      onConfirm={() => remove.mutateAsync()}
      trigger={
        <Button variant="ghost" size="sm" className="text-destructive">
          Excluir
        </Button>
      }
    />
  );
}

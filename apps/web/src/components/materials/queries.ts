'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { teacherErrorMessage } from '@/lib/errors';
import { mimeOf } from '@/lib/materials';
import { putFile, UploadError } from '@/lib/upload';

export type NewMaterial = {
  title: string;
  studentId?: string;
  lessonId?: string;
} & ({ kind: 'file'; file: File } | { kind: 'link'; url: string });

type OnProgress = (fraction: number) => void;

async function uploadFile(file: File, onProgress: OnProgress): Promise<string> {
  const { uploadUrl, storageKey, headers } = await unwrap(
    api.POST('/teacher/materials/upload-url', {
      body: { filename: file.name, mime: mimeOf(file)!, size: file.size },
    }),
  );
  await putFile({ url: uploadUrl, headers, file, onProgress });
  return storageKey;
}

async function createMaterial(input: NewMaterial, onProgress: OnProgress) {
  const { title, studentId, lessonId } = input;
  const source =
    input.kind === 'file'
      ? { storageKey: await uploadFile(input.file, onProgress) }
      : { url: input.url };
  const body = { kind: input.kind, title, studentId, lessonId, ...source };
  return unwrap(api.POST('/teacher/materials', { body }));
}

export function materialErrorMessage(error: unknown): string {
  if (error instanceof UploadError) {
    return 'Não foi possível enviar o arquivo. Confira a conexão e tente de novo.';
  }
  return teacherErrorMessage(error);
}

export function useCreateMaterial(onCreated: () => void) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = React.useState(0);
  const create = useMutation({
    mutationFn: (input: NewMaterial) => createMaterial(input, setProgress),
    onMutate: () => setProgress(0),
    onSuccess: async () => {
      toast.success('Material salvo');
      await queryClient.invalidateQueries({ queryKey: ['materials'] });
      onCreated();
    },
  });
  return { create, progress };
}

export function useDeleteMaterial(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/teacher/materials/{id}', { params: { path: { id } } })),
    onSuccess: async () => {
      toast.success('Material excluído');
      await queryClient.invalidateQueries({ queryKey: ['materials'] });
    },
  });
}

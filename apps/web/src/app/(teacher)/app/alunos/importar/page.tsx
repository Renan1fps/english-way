import * as React from 'react';
import type { Metadata } from 'next';
import { BackLink } from '@/components/layout/back-link';
import { ImportStudents } from '@/components/students/import-students';

export const metadata: Metadata = { title: 'Importar planilha' };

export default function ImportPage() {
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <BackLink href="/app/alunos" label="Alunos" />
      <div className="grid gap-2">
        <h1 className="text-screen-title">Importar planilha</h1>
        <p className="text-body text-muted-foreground">
          Preencha o modelo, salve como CSV e envie. Cada linha vira um aluno.
        </p>
      </div>
      <ImportStudents />
    </div>
  );
}

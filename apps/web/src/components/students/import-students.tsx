'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { PlanNotice } from '@/components/subscription/plan-notice';
import { useIsOutsidePlan } from '@/components/subscription/queries';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { ImportResults, importSummary } from './import-results';

export const TEMPLATE_PATH = '/modelo-alunos.csv';

function uploadCsv(file: File) {
  const form = new FormData();
  // Phones and spreadsheets name the CSV type in several ways; the API accepts this one.
  form.append('file', new File([file], file.name, { type: 'text/csv' }));
  return unwrap(
    api.POST('/teacher/students/import', {
      body: { file: file.name },
      bodySerializer: () => form,
    }),
  );
}

const IMPORT_OUTSIDE_PLAN =
  'Seu plano não inclui a importação de planilha. Cadastre os alunos um a um.';

export function ImportStudents() {
  const isOutsidePlan = useIsOutsidePlan('csv_import');
  return isOutsidePlan ? <PlanNotice message={IMPORT_OUTSIDE_PLAN} /> : <ImportForm />;
}

function ImportForm() {
  const [file, setFile] = React.useState<File>();
  const queryClient = useQueryClient();
  const upload = useMutation({
    mutationFn: uploadCsv,
    onSuccess: async (result) => {
      toast.success(`Importação concluída: ${importSummary(result)}`);
      await queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (file) upload.mutate(file);
  };
  return (
    <div className="grid grid-cols-1 gap-6">
      <Button variant="outline" className="justify-self-start" asChild>
        <a href={TEMPLATE_PATH} download>
          <DownloadIcon aria-hidden="true" />
          Baixar modelo
        </a>
      </Button>
      <form onSubmit={submit} className="grid gap-4">
        <FormError message={upload.error ? errorMessage(upload.error) : undefined} />
        <div className="grid gap-2">
          <Label htmlFor="planilha">Planilha em CSV</Label>
          <Input
            id="planilha"
            type="file"
            accept=".csv,text/csv"
            className="py-2.5"
            onChange={(event) => setFile(event.target.files?.[0])}
          />
          <p className="text-label text-muted-foreground">
            Até 500 alunos e 1 MB. A coluna &quot;nome&quot; é obrigatória.
          </p>
        </div>
        <SubmitButton
          pending={upload.isPending}
          pendingLabel="Importando…"
          disabled={!file || upload.isPending}
          className="sm:justify-self-start"
        >
          Importar alunos
        </SubmitButton>
      </form>
      {upload.data && <ImportResults result={upload.data} />}
    </div>
  );
}

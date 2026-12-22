'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { DownloadIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, API_BASE_PATH } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { clearLocalData } from '@/lib/local-data';

type Role = 'teacher' | 'student';

const COPY: Record<Role, string> = {
  teacher:
    'Excluir a conta apaga os seus alunos, aulas, registros, materiais e cobranças, cancela a assinatura e não pode ser desfeito.',
  student:
    'Excluir a conta apaga o seu acesso e desliga você de todos os professores. Eles mantêm o seu nome nos registros deles. Não pode ser desfeito.',
};

/** LGPD: the person downloads their data or deletes the account. */
export function PrivacySection({ role }: { role: Role }) {
  return (
    <section aria-labelledby="privacidade" className="grid gap-4">
      <h2 id="privacidade" className="text-title">
        Seus dados
      </h2>
      <p className="max-w-[65ch] text-muted-foreground">
        Baixe uma cópia do que guardamos sobre você, em formato JSON. Veja também a{' '}
        <Link href="/privacidade" className="text-primary underline underline-offset-4">
          Política de privacidade
        </Link>
        .
      </p>
      <Button asChild variant="outline" className="justify-self-start">
        <a href={`${API_BASE_PATH}/me/export`} download>
          <DownloadIcon aria-hidden="true" />
          Baixar meus dados
        </a>
      </Button>
      <DeleteAccount role={role} />
    </section>
  );
}

function deleteAccount(role: Role, password: string) {
  const body = { password };
  return role === 'teacher'
    ? unwrap(api.DELETE('/teacher/account', { body }))
    : unwrap(api.DELETE('/student/account', { body }));
}

function DeleteAccount({ role }: { role: Role }) {
  const [password, setPassword] = React.useState('');
  const removal = useMutation({
    mutationFn: () => deleteAccount(role, password),
    // A full load, so nothing of the deleted account stays in memory.
    onSuccess: () => {
      clearLocalData();
      window.location.assign('/');
    },
  });
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" className="justify-self-start text-destructive">
          Excluir conta
        </Button>
      }
      title="Excluir a sua conta?"
      description={COPY[role]}
      confirmLabel="Excluir minha conta"
      pending={removal.isPending || password === ''}
      error={removal.error ? errorMessage(removal.error) : undefined}
      onConfirm={() => removal.mutateAsync()}
    >
      <div className="grid gap-2">
        <Label htmlFor="senha-exclusao">Sua senha</Label>
        <Input
          id="senha-exclusao"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
    </ConfirmDialog>
  );
}

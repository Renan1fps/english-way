import * as React from 'react';
import Link from 'next/link';
import { ChevronRightIcon, CircleCheckIcon, CircleIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';

export type OnboardingState = { hasStudents: boolean; hasPolicy: boolean };

type Step = { label: string; href: string; done: boolean };

// Contracts and invites have nothing in the API to tell whether they were done, so they are never
// ticked here.
function stepsFor({ hasStudents, hasPolicy }: OnboardingState): Step[] {
  return [
    { label: 'Importar alunos', href: '/app/alunos/importar', done: hasStudents },
    { label: 'Configurar política', href: '/app/configuracoes/politica', done: hasPolicy },
    { label: 'Criar contratos', href: '/app/alunos', done: false },
    { label: 'Enviar convites', href: '/app/alunos', done: false },
  ];
}

export function OnboardingChecklist(state: OnboardingState) {
  return (
    <section aria-labelledby="primeiros-passos" className="grid gap-3">
      <h2 id="primeiros-passos" className="text-title">
        Primeiros passos
      </h2>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {stepsFor(state).map((step) => (
            <ChecklistItem key={step.label} {...step} />
          ))}
        </ul>
      </Card>
    </section>
  );
}

function ChecklistItem({ label, href, done }: Step) {
  const Icon = done ? CircleCheckIcon : CircleIcon;
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-3 py-3">
        <Icon
          aria-hidden="true"
          className={done ? 'size-5 text-primary' : 'size-5 text-muted-foreground'}
        />
        <span className="flex-1">{label}</span>
        {done && <span className="text-label text-muted-foreground">Feito</span>}
        <ChevronRightIcon aria-hidden="true" className="size-5 text-muted-foreground" />
      </Link>
    </li>
  );
}

import * as React from 'react';
import Link from 'next/link';
import { ChevronRightIcon, CircleCheckIcon, CircleIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';

export type OnboardingState = {
  hasStudents: boolean;
  hasPolicy: boolean;
  hasAvailability: boolean;
  hasContracts: boolean;
  hasInvites: boolean;
};

type Step = { label: string; href: string; done: boolean };

function stepsFor(state: OnboardingState): Step[] {
  const settings = '/app/configuracoes';
  return [
    { label: 'Importar alunos', href: '/app/alunos/importar', done: state.hasStudents },
    { label: 'Configurar política', href: `${settings}/politica`, done: state.hasPolicy },
    {
      label: 'Definir disponibilidade',
      href: `${settings}/disponibilidade`,
      done: state.hasAvailability,
    },
    { label: 'Criar contratos', href: '/app/alunos', done: state.hasContracts },
    { label: 'Enviar convites', href: '/app/alunos', done: state.hasInvites },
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

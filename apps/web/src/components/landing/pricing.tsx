import * as React from 'react';
import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CONTAINER } from './container';
import { SignUpButton } from './cta';
import { Reveal } from './reveal';
import styles from './landing.module.css';

// Prices decided by the product owner. Profissional is the plan the API sells by default.
const PLANS = [
  {
    name: 'Início',
    price: 'R$ 29,90',
    audience: 'Para quem está começando',
    features: [
      'Até 5 alunos',
      'Agenda e registro de aula',
      'Área do aluno',
      'Regras de cancelamento',
    ],
  },
  {
    name: 'Profissional',
    price: 'R$ 49,90',
    audience: 'Para quem já tem a agenda cheia',
    features: [
      'Até 30 alunos',
      'Tudo do Início',
      'Cobranças e vencimentos',
      'Google Agenda',
      'Materiais por aluno',
      'Importação de planilha',
    ],
    recommended: true,
  },
  {
    name: 'Sem limite',
    price: 'R$ 89,90',
    audience: 'Para quem não quer contar alunos',
    features: ['Alunos ilimitados', 'Tudo do Profissional'],
  },
];

type Plan = (typeof PLANS)[number];

function PlanCard({ name, price, audience, features, recommended }: Plan) {
  const muted = recommended ? 'text-on-blue' : 'text-gray-text';
  return (
    <article
      data-surface={recommended ? 'blue' : undefined}
      className={cn(
        'rounded-panel border bg-white p-7',
        recommended
          ? `${styles.planMain} border-blue bg-blue text-white shadow-float md:py-11`
          : styles.planSide,
      )}
    >
      <h3 className="text-title">{name}</h3>
      <p className={muted}>{audience}</p>
      <p
        className={cn(
          'mt-5 mb-[1.125rem] border-t pt-[1.125rem] text-heading',
          recommended && 'border-white/30',
        )}
      >
        {price}
        <span className={cn('ml-1 text-title font-medium', muted)}>/mês</span>
      </p>
      <SignUpButton variant={recommended ? 'inverse' : 'default'} className="w-full" />
      <ul className="mt-5">
        {features.map((feature) => (
          <li key={feature} className="flex items-center gap-2.5 py-1.5 text-label">
            <CheckIcon
              aria-hidden="true"
              className={cn('size-4 shrink-0', !recommended && 'text-blue')}
            />
            {feature}
          </li>
        ))}
      </ul>
    </article>
  );
}

export function Pricing() {
  return (
    <section id="planos" aria-labelledby="planos-titulo" className="bg-canvas py-18 md:py-26">
      <div className={CONTAINER}>
        <h2 id="planos-titulo" className="text-heading">
          Um preço por mês. Zero comissão.
        </h2>
        <p className="mt-3.5 max-w-[560px] text-title font-normal text-gray-text">
          O que o aluno paga é seu. O TeacherHub não fica com comissão.
        </p>
        <Reveal className={styles.plans}>
          {PLANS.map((plan) => (
            <PlanCard key={plan.name} {...plan} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}

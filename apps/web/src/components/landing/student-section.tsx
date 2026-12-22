import * as React from 'react';
import { CONTAINER } from './container';
import { MockButton } from './cta';
import { Reveal } from './reveal';
import styles from './landing.module.css';

const BENEFITS = [
  'Correções e palavras de cada aula',
  'Próxima aula e reposições disponíveis',
  'Cobranças e o que já foi pago',
  'Abre por um link, sem instalar nada',
];

const PHONE_TITLE = 'mt-5 mb-2.5 text-title';
const PHONE_CARD = 'rounded-card border bg-white px-4 py-3.5';

function Phone() {
  return (
    <figure
      aria-label="Exemplo da área do aluno, com uma correção da última aula"
      className="mx-auto h-[540px] w-full max-w-[345px] overflow-hidden md:h-[560px]"
    >
      <div className={`${styles.phone} h-[700px] bg-wash px-4 pt-8`}>
        <p className="text-label text-gray-text">Oi, Marina</p>
        <div className="mt-4 rounded-card bg-blue p-5 text-white">
          <p className="text-label text-on-blue">Próxima aula</p>
          <p className="mt-0.5 mb-4 text-[2rem] leading-tight font-semibold tracking-[-0.04em] min-[360px]:text-[2.5rem]">
            Quarta, 14:00
          </p>
          <p aria-hidden="true" className="flex gap-3">
            <MockButton variant="inverse">Entrar</MockButton>
            <MockButton variant="ghost" className="border border-white text-white">
              Cancelar aula
            </MockButton>
          </p>
        </div>
        <p className={PHONE_TITLE}>Da última aula</p>
        <p lang="en" className={`${PHONE_CARD} ${styles.correction}`}>
          <del>I live here since 2019.</del>
          <ins>I have lived here since 2019.</ins>
        </p>
        <p className={PHONE_TITLE}>Mensalidade de janeiro</p>
        <div className={`${PHONE_CARD} flex items-center justify-between gap-3`}>
          <div>
            <p className="text-title">R$ 320,00</p>
            <p className="text-label text-gray-text">Vence em 5 de janeiro</p>
          </div>
          <span className="shrink-0 rounded-pill bg-tint px-3 py-1 text-label whitespace-nowrap">
            Em aberto
          </span>
        </div>
      </div>
    </figure>
  );
}

export function StudentSection() {
  return (
    <section aria-labelledby="aluno-titulo" className="border-t">
      <Reveal
        className={`${CONTAINER} grid items-center gap-12 pt-16 md:grid-cols-[1fr_auto] md:pt-24`}
      >
        <div>
          <h2 id="aluno-titulo" className="text-heading">
            O aluno vê que está evoluindo.
          </h2>
          <ul className="mt-7 max-w-[420px]">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="border-t py-3.5 font-medium">
                {benefit}
              </li>
            ))}
          </ul>
        </div>
        <div className="md:w-[345px]">
          <Phone />
        </div>
      </Reveal>
    </section>
  );
}

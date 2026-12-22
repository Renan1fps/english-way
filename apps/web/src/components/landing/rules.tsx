'use client';

import * as React from 'react';
import { CONTAINER } from './container';
import { useReveal, type RevealState } from './motion';
import styles from './landing.module.css';

// The values a visitor can try; each is among the choices of the real policy (lib/policy.ts).
const RULES = {
  notice: { label: 'Antecedência', options: ['24 horas', '12 horas', '48 horas'] },
  late: {
    label: 'Cancelamento em cima da hora',
    options: ['conta como dada', 'não conta como dada'],
  },
  allowance: { label: 'Reposições', options: ['1 reposição por mês', '2 reposições por mês'] },
  expiry: { label: 'Validade', options: ['30 dias', '60 dias', '90 dias'] },
} as const;

type Rule = keyof typeof RULES;

const DEMO_DELAYS_MS = [1200, 2600, 4000];

/** The chosen option of each rule. Plays the first one through until the visitor taps a value. */
function useRuleValues(state: RevealState) {
  const [chosen, setChosen] = React.useState({ notice: 0, late: 0, allowance: 0, expiry: 0 });
  const [touched, setTouched] = React.useState(false);
  const advance = React.useCallback((rule: Rule) => {
    setChosen((now) => ({ ...now, [rule]: (now[rule] + 1) % RULES[rule].options.length }));
  }, []);
  React.useEffect(() => {
    if (state !== 'in' || touched) return;
    const timers = DEMO_DELAYS_MS.map((delay) => setTimeout(() => advance('notice'), delay));
    return () => timers.forEach(clearTimeout);
  }, [state, touched, advance]);
  const choose = (rule: Rule) => {
    setTouched(true);
    advance(rule);
  };
  return { chosen, touched, choose };
}

export function Rules() {
  const { ref, state } = useReveal<HTMLElement>();
  const { chosen, touched, choose } = useRuleValues(state);
  const pill = (rule: Rule) => {
    const { label, options } = RULES[rule];
    const value = options[chosen[rule]];
    return (
      <button type="button" className={styles.pill} onClick={() => choose(rule)}>
        <span className="sr-only">{label}: </span>
        <span key={value} className={styles.swap}>
          {value}
        </span>
      </button>
    );
  };
  return (
    <section
      ref={ref}
      id="regras"
      aria-labelledby="regras-titulo"
      className={`${CONTAINER} py-18 md:py-30`}
    >
      <h2 id="regras-titulo" className="text-heading">
        As regras são suas.
      </h2>
      <p className="mt-3.5 max-w-[560px] text-title font-normal text-gray-text">
        Toque em um valor para mudar. O TeacherHub aplica em cada cancelamento.
      </p>
      {/* Only announced once the visitor changes a value, not while the example plays. */}
      <p aria-live={touched ? 'polite' : 'off'} className={styles.sentence}>
        Cancelou com menos de {pill('notice')}, a aula {pill('late')}. Cancelando no prazo, o aluno
        ganha até {pill('allowance')}, válida por {pill('expiry')}.
      </p>
    </section>
  );
}

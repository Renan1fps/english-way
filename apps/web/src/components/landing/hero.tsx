import * as React from 'react';
import { CONTAINER } from './container';
import { SignUpButton } from './cta';
import { LessonTimeline } from './lesson-timeline';
import styles from './landing.module.css';

const HEADLINE = ['Você dá a aula.', 'O resto fica', 'em ordem.'];

export function Hero() {
  return (
    <section
      className={`${CONTAINER} grid items-center gap-11 pt-7 pb-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-14 lg:pb-26`}
    >
      <div>
        <h1 className="text-hero">
          {HEADLINE.map((line, index) => (
            <React.Fragment key={line}>
              <span className={styles.line}>
                <span style={{ '--d': index } as React.CSSProperties}>{line}</span>
              </span>{' '}
            </React.Fragment>
          ))}
        </h1>
        <p className="mt-6 mb-8 max-w-[430px] text-title font-normal text-gray-text">
          Agenda, registro, reposição e cobrança dos seus alunos particulares de inglês.
        </p>
        <div className="flex flex-wrap items-center gap-5">
          <SignUpButton className="w-full sm:w-auto" />
          <a href="#dia" className="px-1 py-3 font-medium underline underline-offset-4">
            Ver o dia por dentro
          </a>
        </div>
      </div>
      <LessonTimeline />
    </section>
  );
}

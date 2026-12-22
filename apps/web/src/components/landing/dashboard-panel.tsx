import * as React from 'react';
import { CalendarDaysIcon, CheckIcon } from 'lucide-react';
import { CONTAINER } from './container';
import { DashboardScreen } from './dashboard-screen';
import { TiltingPanel } from './tilting-panel';
import styles from './landing.module.css';

export function DashboardPanel() {
  return (
    <TiltingPanel id="dia" aria-labelledby="dia-titulo">
      <span aria-hidden="true" className={`${styles.icon} ${styles.iconCalendar}`}>
        <CalendarDaysIcon className="size-9" />
      </span>
      <span aria-hidden="true" className={`${styles.icon} ${styles.iconCheck}`}>
        <CheckIcon className="size-9" />
      </span>
      <div className={`${CONTAINER} max-md:px-2.5`}>
        <h2 id="dia-titulo" className="px-2 text-heading md:px-0">
          Seu dia, já organizado.
        </h2>
        <p className="mt-3.5 max-w-[520px] px-2 text-title font-normal text-on-blue md:px-0">
          O que fazer agora, quem vem depois e quantas aulas restam para cada aluno.
        </p>
        <DashboardScreen />
      </div>
    </TiltingPanel>
  );
}

import * as React from 'react';
import { cn } from '@/lib/utils';
import { MockButton } from './cta';
import styles from './landing.module.css';

const CARD = 'rounded-card border bg-white px-[1.125rem] py-4';
const ROW = 'flex items-center justify-between gap-3';
const NOTE = 'block text-label text-gray-text';

type StepProps = { time: string; className?: string; children: React.ReactNode };

function Step({ time, className, children }: StepProps) {
  return (
    <li className={styles.step}>
      <time className="pt-3 text-right text-label font-semibold">{time}</time>
      <div className={cn(CARD, className)}>{children}</div>
    </li>
  );
}

// One lesson from start to payment. The people and amounts are examples.
export function LessonTimeline() {
  return (
    <ol aria-label="Exemplo: uma aula, do começo ao pagamento" className={styles.timeline}>
      <Step time="14:00" className="border-blue bg-blue text-white">
        <div className={cn(ROW, 'flex-wrap')}>
          <div>
            <p className="font-semibold">Marina Duarte</p>
            <p className="text-label text-on-blue">B1, 60 minutos</p>
          </div>
          <span aria-hidden="true">
            <MockButton variant="inverse">Abrir aula</MockButton>
          </span>
        </div>
      </Step>
      <Step time="15:01">
        <p className="font-semibold">Aula registrada</p>
        <p className={NOTE}>Present perfect vs. past simple</p>
        <p lang="en" className={styles.words}>
          <span>look forward to</span> <span>so far</span>
        </p>
      </Step>
      <Step time="15:02">
        <div className={cn(ROW, 'max-sm:flex-col max-sm:items-stretch')}>
          <div>
            <p className="font-semibold">Resumo pronto</p>
            <p className={NOTE}>Com a tarefa de quarta</p>
          </div>
          <span aria-hidden="true" className="grid">
            <MockButton variant="outline">Enviar no WhatsApp</MockButton>
          </span>
        </div>
      </Step>
      <Step time="Dia 5">
        <div className={ROW}>
          <div>
            <p className="font-semibold">Mensalidade de janeiro</p>
            <p className={NOTE}>Recebida por Pix</p>
          </div>
          <p className="text-title whitespace-nowrap">R$ 320,00</p>
        </div>
      </Step>
    </ol>
  );
}

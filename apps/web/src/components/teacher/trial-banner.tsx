import * as React from 'react';
import { ClockIcon } from 'lucide-react';

function trialMessage(daysLeft: number): string {
  if (daysLeft === 0) return 'Seu período de teste terminou.';
  if (daysLeft === 1) return 'Seu teste grátis termina em 1 dia.';
  return `Seu teste grátis termina em ${daysLeft} dias.`;
}

export function TrialBanner({ daysLeft }: { daysLeft: number }) {
  return (
    <p
      role="note"
      className="mb-6 flex items-center gap-2 rounded-control bg-blue-pale px-4 py-3 text-label text-blue-hover"
    >
      <ClockIcon aria-hidden="true" className="size-5 shrink-0" />
      {trialMessage(daysLeft)}
    </p>
  );
}

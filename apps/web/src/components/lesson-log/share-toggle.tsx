import * as React from 'react';
import { LockIcon, UsersIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type ShareToggleProps = {
  shared: boolean;
  /** What is shared, for a screen reader: "lição de casa", or the word itself. */
  subject: string;
  onChange: (shared: boolean) => void;
};

// Says which state it is in with a word and an icon, never with color alone.
export function ShareToggle({ shared, subject, onChange }: ShareToggleProps) {
  const Icon = shared ? UsersIcon : LockIcon;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={shared}
      aria-label={`Compartilhar ${subject} com o aluno`}
      onClick={() => onChange(!shared)}
      className={cn(
        'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 justify-self-start rounded-pill border px-3 text-label',
        shared ? 'border-transparent text-blue-hover' : 'border-field-line bg-tint text-black',
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
      {shared ? 'Aluno vê' : 'Privado'}
    </button>
  );
}

import * as React from 'react';
import { cn } from '@/lib/utils';

// Text stays at 16px on every width: anything smaller makes iOS zoom in on focus.
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-12 w-full min-w-0 rounded-control border border-input bg-background px-3.5 text-body text-foreground file:border-0 file:bg-transparent file:text-label placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}

export { Input };

import * as React from 'react';
import { cn } from '@/lib/utils';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-24 w-full rounded-control border border-input bg-background px-3.5 py-3 text-body text-foreground aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };

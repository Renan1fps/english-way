import * as React from 'react';
import { cn } from '@/lib/utils';

// Static on purpose: the app does not loop animations (DESIGN.md).
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('rounded-control bg-muted', className)}
      {...props}
    />
  );
}

export { Skeleton };

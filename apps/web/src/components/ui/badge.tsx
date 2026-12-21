import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

// A status is always a word, sometimes with an icon; color only supports it (DESIGN.md).
const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-pill border border-transparent px-3 py-0.5 text-label whitespace-nowrap [&>svg]:size-3.5',
  {
    variants: {
      variant: {
        default: 'bg-muted text-foreground',
        accent: 'bg-accent text-accent-foreground',
        outline: 'border-border text-foreground',
        destructive: 'border-destructive text-destructive',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

type BadgeProps = React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean };

function Badge({ className, variant, asChild = false, ...props }: BadgeProps) {
  const Comp = asChild ? Slot.Root : 'span';
  return (
    <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };

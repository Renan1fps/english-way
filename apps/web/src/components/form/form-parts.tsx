import * as React from 'react';
import { OctagonXIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 text-body text-destructive">
      <OctagonXIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      {message}
    </p>
  );
}

type SubmitButtonProps = React.ComponentProps<typeof Button> & {
  pending: boolean;
  pendingLabel: string;
};

export function SubmitButton({ pending, pendingLabel, children, ...props }: SubmitButtonProps) {
  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

// The main action of a form sticks to the bottom on phones, above the floating navigation.
export function FormActions({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-wrap gap-2 border-t bg-wash px-4 py-3 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 [&>*]:flex-1 sm:[&>*]:flex-none',
        className,
      )}
      {...props}
    />
  );
}

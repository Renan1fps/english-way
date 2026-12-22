import * as React from 'react';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const SIGN_UP_PATH = '/cadastro';

type Variant = Parameters<typeof Button>[0]['variant'];

export function SignUpButton({ variant, className }: { variant?: Variant; className?: string }) {
  return (
    <Button variant={variant} className={className} asChild>
      <Link href={SIGN_UP_PATH}>Testar grátis</Link>
    </Button>
  );
}

type MockButtonProps = { variant?: Variant; className?: string; children: React.ReactNode };

// A button drawn inside an example screen: it looks like one and does nothing.
export function MockButton({ variant, className, children }: MockButtonProps) {
  return (
    <span className={cn(buttonVariants({ variant, size: 'sm' }), 'pointer-events-none', className)}>
      {children}
    </span>
  );
}

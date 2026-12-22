import * as React from 'react';
import Link from 'next/link';
import { ChevronRightIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

// Rows in one card, separated by hairlines (DESIGN.md).
export function ListCard({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <Card className="gap-0 py-0">
      <ul className={cn('divide-y', className)} {...props} />
    </Card>
  );
}

export function LinkRow({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center justify-between gap-3 py-3">
        <span className="grid min-w-0 gap-1 wrap-anywhere">{children}</span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

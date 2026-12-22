import * as React from 'react';
import Link from 'next/link';
import { ChevronLeftIcon } from 'lucide-react';

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1 justify-self-start text-label text-muted-foreground hover:text-foreground"
    >
      <ChevronLeftIcon aria-hidden="true" className="size-5" />
      {label}
    </Link>
  );
}

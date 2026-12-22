import * as React from 'react';
import Link from 'next/link';
import { LockIcon } from 'lucide-react';

export function PlanNotice({ message }: { message: string }) {
  return (
    <div
      role="note"
      className="flex flex-wrap items-center gap-x-3 rounded-control border bg-white px-4 py-2 text-label"
    >
      <LockIcon aria-hidden="true" className="size-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-52 py-2">{message}</p>
      <Link href="/app/assinatura" className="inline-flex min-h-11 items-center text-primary">
        Ver planos
      </Link>
    </div>
  );
}

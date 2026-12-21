import * as React from 'react';
import { Wordmark } from '@/components/layout/wordmark';

export default function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-dvh">
      <header className="px-4 py-5">
        <Wordmark />
      </header>
      <main className="mx-auto w-full max-w-[400px] px-4 pt-6 pb-10">{children}</main>
    </div>
  );
}

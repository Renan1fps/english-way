'use client';

import * as React from 'react';
import { BottomNav } from './bottom-nav';
import { STUDENT_NAV } from './nav-items';

// One column, at most 640px wide, with the bottom navigation on every screen size.
export function StudentShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-dvh bg-wash">
      <main className="mx-auto w-full max-w-[640px] px-4 pt-6 pb-28">{children}</main>
      <BottomNav items={STUDENT_NAV} />
    </div>
  );
}

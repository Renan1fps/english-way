'use client';

import * as React from 'react';
import { BottomNav } from './bottom-nav';
import { studentNav } from './nav-items';

type StudentShellProps = { studentId: string; children: React.ReactNode };

// One column, at most 640px wide, with the bottom navigation on every screen size.
export function StudentShell({ studentId, children }: Readonly<StudentShellProps>) {
  return (
    <div className="min-h-dvh bg-wash">
      <main className="mx-auto w-full max-w-[640px] px-4 pt-6 pb-28">{children}</main>
      <BottomNav items={studentNav(studentId)} />
    </div>
  );
}

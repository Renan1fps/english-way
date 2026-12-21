'use client';

import * as React from 'react';
import { BottomNav } from './bottom-nav';
import { TEACHER_NAV } from './nav-items';
import { SideNav } from './side-nav';

// Sidebar from 1024px, floating bottom navigation below it. A client component because the
// navigation items carry icon components, which cannot cross from a server component.
export function TeacherShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-dvh bg-wash lg:bg-canvas lg:pl-[200px]">
      <a
        href="#conteudo"
        // Kept above the screen until focused, so it takes the same size in both states.
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-pill bg-white px-4 py-3 text-label shadow-float focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <SideNav items={TEACHER_NAV} />
      <main id="conteudo" tabIndex={-1} className="px-4 pt-6 pb-28 lg:px-8 lg:pb-8">
        {children}
      </main>
      <BottomNav items={TEACHER_NAV} className="lg:hidden" />
    </div>
  );
}

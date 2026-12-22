import * as React from 'react';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Providers } from '@/components/providers';
import { PwaSetup } from '@/components/pwa/pwa-setup';
import { Toaster } from '@/components/ui/sonner';
import { THEME_COLOR } from '@/lib/theme';
import './globals.css';

// Self-hosted and unmodified. `dev` and `build` download the files (scripts/fonts.mjs):
// the license (fonts/FFL.txt) does not allow committing them.
const generalSans = localFont({
  src: [
    { path: './fonts/GeneralSans-Regular.woff2', weight: '400' },
    { path: './fonts/GeneralSans-Medium.woff2', weight: '500' },
    { path: './fonts/GeneralSans-Semibold.woff2', weight: '600' },
  ],
  variable: '--font-general-sans',
});

export const metadata: Metadata = {
  title: { default: 'TeacherHub', template: '%s · TeacherHub' },
  description: 'Agenda, registro, reposição e cobrança dos seus alunos particulares de inglês.',
};

// iOS has no install prompt: these make the home screen shortcut open as an app.
metadata.appleWebApp = { capable: true, title: 'TeacherHub', statusBarStyle: 'default' };

export const viewport: Viewport = { themeColor: THEME_COLOR, viewportFit: 'cover' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={generalSans.variable}>
      <body className="font-sans">
        <Providers>{children}</Providers>
        <Toaster />
        <PwaSetup />
      </body>
    </html>
  );
}

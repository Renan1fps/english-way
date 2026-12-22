import * as React from 'react';
import { Wordmark } from '@/components/layout/wordmark';

export type LegalSection = { title: string; body: string };

type LegalPageProps = { title: string; sections: LegalSection[] };

/** A placeholder until a lawyer writes the real text, and it says so. */
export function LegalPage({ title, sections }: Readonly<LegalPageProps>) {
  return (
    <div className="min-h-dvh">
      <header className="px-4 py-5">
        <Wordmark />
      </header>
      <main className="mx-auto grid w-full max-w-[65ch] gap-6 px-4 pt-4 pb-16">
        <h1 className="text-screen-title">{title}</h1>
        <p role="note" className="font-medium">
          Texto provisório, ainda sem revisão jurídica. Será substituído antes do lançamento.
        </p>
        {sections.map((section) => (
          <section key={section.title} className="grid gap-2">
            <h2 className="text-title">{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </main>
    </div>
  );
}

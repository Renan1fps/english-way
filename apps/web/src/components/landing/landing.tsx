import * as React from 'react';
import Link from 'next/link';
import { Wordmark } from '@/components/layout/wordmark';
import { Button } from '@/components/ui/button';
import { SIGN_IN_PATH } from '@/lib/session';
import { CONTAINER } from './container';
import { SignUpButton } from './cta';
import { DashboardPanel } from './dashboard-panel';
import { Hero } from './hero';
import { Pricing } from './pricing';
import { Rules } from './rules';
import { StudentSection } from './student-section';
import styles from './landing.module.css';

const SECTION_LINKS = [
  { href: '#dia', label: 'Seu dia' },
  { href: '#regras', label: 'Regras' },
  { href: '#planos', label: 'Planos' },
];

function Header() {
  return (
    <header className={`${CONTAINER} flex items-center gap-7 py-5`}>
      <Wordmark className="mr-auto" />
      <nav aria-label="Seções" className="hidden gap-8 md:flex">
        {SECTION_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="py-2.5 text-body text-gray-text hover:text-black"
          >
            {link.label}
          </a>
        ))}
      </nav>
      <Button variant="outline" asChild>
        <Link href={SIGN_IN_PATH}>Entrar</Link>
      </Button>
    </header>
  );
}

function Closing() {
  return (
    <section
      className={`${CONTAINER} flex flex-col items-start justify-between gap-8 py-20 md:flex-row md:items-center`}
    >
      <h2 className="text-heading">Comece pela próxima aula.</h2>
      <SignUpButton className="w-full md:w-auto" />
    </section>
  );
}

export function Landing() {
  return (
    <div className={styles.page}>
      <Header />
      <main>
        <Hero />
        <DashboardPanel />
        <Rules />
        <StudentSection />
        <Pricing />
        <Closing />
      </main>
    </div>
  );
}

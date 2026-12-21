import * as React from 'react';
import { PlaceholderScreen } from './placeholder-screen';
import { Wordmark } from './wordmark';

type MessagePageProps = { title: string; description: string; children: React.ReactNode };

// A full page for when there is no screen to show: what happened and the way out.
export function MessagePage({ title, description, children }: Readonly<MessagePageProps>) {
  return (
    <div className="min-h-dvh">
      <header className="px-4 py-5">
        <Wordmark />
      </header>
      <main className="mx-auto grid w-full max-w-[400px] justify-items-start gap-6 px-4 pt-6">
        <PlaceholderScreen title={title} description={description} />
        {children}
      </main>
    </div>
  );
}

import * as React from 'react';

export function AuthHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6 grid gap-2">
      <h1 className="text-screen-title">{title}</h1>
      <p className="text-body text-muted-foreground">{description}</p>
    </div>
  );
}

export const AUTH_LINK_CLASS =
  'inline-flex min-h-11 items-center text-label text-primary underline-offset-4 hover:underline';

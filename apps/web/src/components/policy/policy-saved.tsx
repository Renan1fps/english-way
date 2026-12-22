import * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

// The consequences as the API describes the policy it just saved.
export function PolicySaved({ explanations }: { explanations: string[] }) {
  return (
    <div className="grid gap-4">
      <h2 className="text-title">Política salva</h2>
      <Card>
        <ul className="grid gap-2">
          {explanations.map((explanation) => (
            <li key={explanation}>{explanation}</li>
          ))}
        </ul>
      </Card>
      <Button className="sm:justify-self-start" asChild>
        <Link href="/app">Ir para a agenda</Link>
      </Button>
    </div>
  );
}

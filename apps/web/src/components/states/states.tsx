import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { errorMessage } from '@/lib/errors';

// What will appear here, in one sentence, and the action that fills it.
export function EmptyState({ message, children }: { message: string; children?: React.ReactNode }) {
  return (
    <Card className="items-start gap-4 p-6">
      <p className="max-w-[65ch] text-body text-muted-foreground">{message}</p>
      {children}
    </Card>
  );
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Card role="alert" className="items-start gap-4 p-6">
      <p className="text-body">{errorMessage(error)}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Tentar de novo
      </Button>
    </Card>
  );
}

const SKELETON_ROWS = 4;

export function ListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="grid gap-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: SKELETON_ROWS }, (_, row) => (
        <Skeleton key={row} className="h-16" />
      ))}
    </div>
  );
}

import * as React from 'react';
import { FormError } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/errors';

type PagedQuery = {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  error: unknown;
  fetchNextPage: () => unknown;
};

export function LoadMore({ query }: { query: PagedQuery }) {
  if (!query.hasNextPage) return null;
  return (
    <div className="grid gap-2">
      <FormError message={query.error ? errorMessage(query.error) : undefined} />
      <Button
        variant="outline"
        disabled={query.isFetchingNextPage}
        onClick={() => void query.fetchNextPage()}
      >
        {query.isFetchingNextPage ? 'Carregando…' : 'Ver mais'}
      </Button>
    </div>
  );
}

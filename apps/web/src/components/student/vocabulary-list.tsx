'use client';

import * as React from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { dayKey, formatMonth } from '@/lib/format';
import type { VocabularyEntry, VocabularyPage } from '@/lib/student';
import { useDebounced } from '@/lib/use-debounced';
import { LoadMore } from './load-more';
import { ListCard } from './section';

const SEARCH_DELAY_MS = 250;
const SEARCH_MAX_LENGTH = 120;

type VocabularyListProps = { studentId: string; timeZone: string; firstPage: VocabularyPage };

export function VocabularyList({ studentId, timeZone, firstPage }: VocabularyListProps) {
  const [search, setSearch] = React.useState('');
  const q = useDebounced(search.trim(), SEARCH_DELAY_MS);
  const words = useWords({ studentId, q, firstPage });
  return (
    <div className="grid gap-4">
      <div className="relative">
        <SearchIcon
          aria-hidden="true"
          className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Buscar no vocabulário"
          placeholder="Buscar palavra"
          className="pl-11"
          maxLength={SEARCH_MAX_LENGTH}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <Results words={words} timeZone={timeZone} isSearching={Boolean(q)} />
    </div>
  );
}

type WordsInput = { studentId: string; q: string; firstPage: VocabularyPage };

function useWords({ studentId, q, firstPage }: WordsInput) {
  return useInfiniteQuery({
    queryKey: ['student-vocabulary', studentId, q],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/student/enrollments/{sid}/vocabulary', {
          params: { path: { sid: studentId }, query: { q: q || undefined, cursor: pageParam } },
        }),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialData: q ? undefined : { pages: [firstPage], pageParams: [undefined] },
    placeholderData: keepPreviousData,
  });
}

type ResultsProps = {
  words: ReturnType<typeof useWords>;
  timeZone: string;
  isSearching: boolean;
};

function Results({ words, timeZone, isSearching }: ResultsProps) {
  if (words.isError && !words.data) {
    return <LoadError error={words.error} onRetry={() => void words.refetch()} />;
  }
  if (!words.data) return <ListSkeleton label="Carregando vocabulário" />;
  const items = words.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return (
      <EmptyState
        message={
          isSearching
            ? 'Nenhuma palavra com essa busca.'
            : 'As palavras novas de cada aula aparecem aqui.'
        }
      />
    );
  }
  const months = Map.groupBy(items, (item) => dayKey(item.lessonStartsAt, timeZone).slice(0, 7));
  return (
    <>
      {[...months].map(([month, entries]) => (
        <Month key={month} month={month} entries={entries} />
      ))}
      <LoadMore query={words} />
    </>
  );
}

function Month({ month, entries }: { month: string; entries: VocabularyEntry[] }) {
  return (
    <section aria-labelledby={`month-${month}`} className="grid gap-2">
      <h2 id={`month-${month}`} className="text-title first-letter:uppercase">
        {formatMonth(month)}
      </h2>
      <ListCard>
        {entries.map(({ id, content, correction }) => (
          <li key={id} className="grid gap-0.5 py-3 wrap-anywhere">
            <span lang="en" className="font-medium">
              {content}
            </span>
            {correction && <span className="text-label text-muted-foreground">{correction}</span>}
          </li>
        ))}
      </ListCard>
    </section>
  );
}

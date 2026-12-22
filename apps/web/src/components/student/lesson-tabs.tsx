'use client';

import * as React from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { LessonPage, LessonScope } from '@/lib/student';
import { LessonRow } from './lesson-row';
import { ListCard } from './section';
import { LoadMore } from './load-more';

const EMPTY_MESSAGES: Record<LessonScope, string> = {
  upcoming: 'Suas próximas aulas aparecem aqui quando o professor marcar.',
  past: 'As aulas já dadas aparecem aqui, com o resumo de cada uma.',
};

type LessonTabsProps = { studentId: string; timeZone: string; upcoming: LessonPage };

export function LessonTabs({ studentId, timeZone, upcoming }: LessonTabsProps) {
  const shared = { studentId, timeZone };
  return (
    <Tabs defaultValue="upcoming">
      <TabsList aria-label="Quais aulas">
        <TabsTrigger value="upcoming">Próximas</TabsTrigger>
        <TabsTrigger value="past">Anteriores</TabsTrigger>
      </TabsList>
      <TabsContent value="upcoming">
        <LessonList {...shared} scope="upcoming" firstPage={upcoming} />
      </TabsContent>
      <TabsContent value="past">
        <LessonList {...shared} scope="past" />
      </TabsContent>
    </Tabs>
  );
}

type LessonListProps = {
  studentId: string;
  timeZone: string;
  scope: LessonScope;
  // Rendered by the server, so the first screen needs no request.
  firstPage?: LessonPage;
};

function LessonList({ studentId, timeZone, scope, firstPage }: LessonListProps) {
  const lessons = useInfiniteQuery({
    queryKey: ['student-lessons', studentId, scope],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/student/enrollments/{sid}/lessons', {
          params: { path: { sid: studentId }, query: { scope, cursor: pageParam } },
        }),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialData: firstPage && { pages: [firstPage], pageParams: [undefined] },
  });
  if (lessons.isError && !lessons.data) {
    return <LoadError error={lessons.error} onRetry={() => void lessons.refetch()} />;
  }
  if (!lessons.data) return <ListSkeleton label="Carregando aulas" />;
  const items = lessons.data.pages.flatMap((page) => page.items);
  if (items.length === 0) return <EmptyState message={EMPTY_MESSAGES[scope]} />;
  return (
    <div className="grid gap-3">
      <ListCard aria-label="Aulas">
        {items.map((lesson) => (
          <LessonRow key={lesson.id} studentId={studentId} lesson={lesson} timeZone={timeZone} />
        ))}
      </ListCard>
      <LoadMore query={lessons} />
    </div>
  );
}

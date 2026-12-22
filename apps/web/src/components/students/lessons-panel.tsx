'use client';

import * as React from 'react';
import Link from 'next/link';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { LessonBadges } from '@/components/lessons/lesson-badges';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { errorMessage, teacherErrorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { lessonHref } from '@/lib/lessons';
import { addDays, dayOf, endOfDay, longDayLabel, timeOf, today } from '@/lib/time';

const DEFAULT_MAKEUP_DAYS = 30;

type PanelProps = { studentId: string; timeZone: string };

type Entry = components['schemas']['TimelineEntryDto'];

export function LessonsPanel(props: PanelProps) {
  return (
    <div className="grid grid-cols-1 gap-6">
      <Makeups {...props} />
      <Timeline {...props} />
    </div>
  );
}

function Makeups({ studentId, timeZone }: PanelProps) {
  const makeups = useQuery({
    queryKey: ['makeups', studentId],
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/makeups', { params: { path: { id: studentId } } })),
  });
  return (
    <section aria-labelledby="reposicoes" className="grid gap-3">
      <h2 id="reposicoes" className="text-title">
        Reposições disponíveis
      </h2>
      {makeups.isError && (
        <LoadError error={makeups.error} onRetry={() => void makeups.refetch()} />
      )}
      {makeups.isPending && <ListSkeleton label="Carregando reposições" />}
      {makeups.data?.length === 0 && (
        <p className="text-muted-foreground">Este aluno não tem reposições para usar.</p>
      )}
      {Boolean(makeups.data?.length) && (
        <Card className="gap-0 py-0">
          <ul aria-label="Reposições" className="divide-y">
            {makeups.data?.map(({ id, expiresAt, sourceLessonStartsAt }) => (
              <li key={id} className="flex items-center justify-between gap-3 py-3">
                <span className="grid gap-1">
                  <span className="font-medium">Vale até {formatDate(expiresAt, timeZone)}</span>
                  <span className="text-label text-muted-foreground">
                    {sourceLessonStartsAt
                      ? `Da aula de ${formatDate(sourceLessonStartsAt, timeZone)}`
                      : 'Concedida por você'}
                  </span>
                </span>
                <RemoveMakeup id={id} studentId={studentId} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <GrantMakeup studentId={studentId} timeZone={timeZone} />
    </section>
  );
}

function RemoveMakeup({ id, studentId }: { id: string; studentId: string }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/teacher/makeups/{id}', { params: { path: { id } } })),
    onSuccess: () => toast.success('Reposição removida'),
    // A refusal means the list is out of date, so it reloads either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['makeups', studentId] }),
  });
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="sm" className="text-destructive">
          Remover
        </Button>
      }
      title="Remover esta reposição?"
      description="O aluno não vai mais poder marcar esta reposição. Não dá para desfazer."
      confirmLabel="Remover reposição"
      pending={remove.isPending}
      error={remove.error ? teacherErrorMessage(remove.error) : undefined}
      onConfirm={() => remove.mutateAsync()}
    />
  );
}

function GrantMakeup({ studentId, timeZone }: PanelProps) {
  const currentDay = today(timeZone);
  const [day, setDay] = React.useState(() => addDays(currentDay, DEFAULT_MAKEUP_DAYS));
  const queryClient = useQueryClient();
  const grant = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/teacher/students/{id}/makeups', {
          params: { path: { id: studentId } },
          body: { expiresAt: endOfDay(day, timeZone) },
        }),
      ),
    onSuccess: async () => {
      toast.success('Reposição concedida');
      await queryClient.invalidateQueries({ queryKey: ['makeups', studentId] });
    },
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    grant.mutate();
  };
  return (
    <form onSubmit={submit} className="grid gap-2">
      <FormError message={grant.error ? errorMessage(grant.error) : undefined} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-40 flex-1 gap-1 text-label sm:flex-none">
          Vale até
          <Input
            type="date"
            required
            min={currentDay}
            value={day}
            onChange={(event) => setDay(event.target.value)}
          />
        </label>
        <SubmitButton variant="outline" pending={grant.isPending} pendingLabel="Concedendo…">
          Conceder reposição
        </SubmitButton>
      </div>
    </form>
  );
}

function Timeline({ studentId, timeZone }: PanelProps) {
  const timeline = useInfiniteQuery({
    queryKey: ['timeline', studentId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam: cursor }) =>
      unwrap(
        api.GET('/teacher/students/{id}/timeline', {
          params: { path: { id: studentId }, query: { cursor } },
        }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const entries = timeline.data?.pages.flatMap((page) => page.items);
  return (
    <section aria-labelledby="linha-do-tempo" className="grid gap-3">
      <h2 id="linha-do-tempo" className="text-title">
        Aulas
      </h2>
      {timeline.isError && (
        <LoadError error={timeline.error} onRetry={() => void timeline.refetch()} />
      )}
      {timeline.isPending && <ListSkeleton label="Carregando aulas" />}
      {entries?.length === 0 && <EmptyState message="As aulas deste aluno aparecem aqui." />}
      {Boolean(entries?.length) && (
        <Card className="gap-0 py-0">
          <ol aria-label="Aulas" className="divide-y">
            {entries?.map((entry) => (
              <TimelineRow key={entry.lessonId} entry={entry} timeZone={timeZone} />
            ))}
          </ol>
        </Card>
      )}
      {timeline.hasNextPage && (
        <Button
          variant="outline"
          className="justify-self-start"
          disabled={timeline.isFetchingNextPage}
          onClick={() => void timeline.fetchNextPage()}
        >
          Ver aulas anteriores
        </Button>
      )}
    </section>
  );
}

function logSummary({ log, status }: Entry): string | null {
  if (!log) return status === 'completed' || status === 'no_show' ? 'Sem registro' : null;
  const counts = [
    log.vocabularyCount && `${log.vocabularyCount} no vocabulário`,
    log.errorCount && `${log.errorCount} ${log.errorCount === 1 ? 'erro' : 'erros'}`,
  ];
  return [log.topic ?? 'Aula registrada', ...counts].filter(Boolean).join(' · ');
}

function TimelineRow({ entry, timeZone }: { entry: Entry; timeZone: string }) {
  const { lessonId: id, startsAt, log } = entry;
  return (
    <li>
      <Link href={lessonHref({ id, startsAt }, timeZone)} className="grid gap-1.5 py-3">
        <span className="font-medium first-letter:uppercase">
          {longDayLabel(dayOf(startsAt, timeZone))}, {timeOf(startsAt, timeZone)}
        </span>
        <LessonBadges {...entry} />
        <span className="text-label break-words text-muted-foreground">{logSummary(entry)}</span>
        {log?.homework && (
          <span className="line-clamp-2 text-label break-words text-muted-foreground">
            Lição: {log.homework}
          </span>
        )}
      </Link>
    </li>
  );
}

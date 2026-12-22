'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleCheckIcon, TriangleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormError } from '@/components/form/form-parts';
import { ListSkeleton, LoadError } from '@/components/states/states';
import { PlanNotice } from '@/components/subscription/plan-notice';
import { useIsOutsidePlan } from '@/components/subscription/queries';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { api, API_BASE_PATH } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { teacherErrorMessage } from '@/lib/errors';

type Calendar = components['schemas']['CalendarDto'];
export type CalendarOutcome = 'ok' | 'erro';

const CALENDAR_KEY = ['calendar'];
// A full page load: the API sends the browser on to Google.
const CONNECT_HREF = `${API_BASE_PATH}/teacher/calendar/connect`;

export function CalendarScreen({ outcome }: { outcome?: CalendarOutcome }) {
  const calendar = useQuery({
    queryKey: CALENDAR_KEY,
    queryFn: () => unwrap(api.GET('/teacher/calendar')),
  });
  return (
    <div className="grid grid-cols-1 gap-4">
      <p className="max-w-[65ch] text-muted-foreground">
        As aulas marcadas entram na sua Google Agenda e acompanham remarcações e cancelamentos.
      </p>
      {outcome === 'erro' && (
        <FormError message="Não foi possível conectar. Tente de novo e permita o acesso à agenda." />
      )}
      {calendar.isError && (
        <LoadError error={calendar.error} onRetry={() => void calendar.refetch()} />
      )}
      {calendar.isPending && <ListSkeleton label="Carregando Google Agenda" />}
      {calendar.data && <Connection calendar={calendar.data} />}
    </div>
  );
}

const CALENDAR_OUTSIDE_PLAN =
  'Seu plano não inclui o Google Agenda. As aulas não são enviadas para a sua agenda.';

function Connection({ calendar }: { calendar: Calendar }) {
  const isOutsidePlan = useIsOutsidePlan('calendar');
  if (isOutsidePlan) {
    return (
      <>
        <PlanNotice message={CALENDAR_OUTSIDE_PLAN} />
        {calendar.connected && <Disconnect />}
      </>
    );
  }
  if (!calendar.connected) {
    return (
      <Button asChild className="justify-self-start">
        <a href={CONNECT_HREF}>Conectar Google Agenda</a>
      </Button>
    );
  }
  const isBroken = calendar.status === 'broken';
  const Icon = isBroken ? TriangleAlertIcon : CircleCheckIcon;
  return (
    <Card className="items-start gap-4">
      <Badge variant={isBroken ? 'destructive' : 'default'}>
        <Icon aria-hidden="true" />
        {isBroken ? 'Conexão interrompida' : 'Conectada'}
      </Badge>
      {isBroken && (
        <>
          <p role="alert">
            O Google recusou o acesso e as aulas pararam de ser enviadas. Conecte de novo.
          </p>
          <Button asChild>
            <a href={CONNECT_HREF}>Conectar de novo</a>
          </Button>
        </>
      )}
      <MeetToggle isOn={calendar.createMeetLinks} />
      <Disconnect />
    </Card>
  );
}

function MeetToggle({ isOn }: { isOn: boolean }) {
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: (createMeetLinks: boolean) =>
      unwrap(api.PATCH('/teacher/calendar', { body: { createMeetLinks } })),
    onSuccess: (calendar) => queryClient.setQueryData(CALENDAR_KEY, calendar),
    onError: (error) => toast.error(teacherErrorMessage(error)),
  });
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-blue"
        checked={update.isPending ? update.variables : isOn}
        disabled={update.isPending}
        onChange={(event) => update.mutate(event.target.checked)}
      />
      Criar link do Google Meet nas aulas
    </label>
  );
}

function Disconnect() {
  const queryClient = useQueryClient();
  const disconnect = useMutation({
    mutationFn: () => unwrap(api.DELETE('/teacher/calendar')),
    onSuccess: async () => {
      toast.success('Google Agenda desconectada');
      await queryClient.invalidateQueries({ queryKey: CALENDAR_KEY });
    },
  });
  return (
    <ConfirmDialog
      title="Desconectar Google Agenda"
      description="Os eventos já criados continuam na sua agenda. Aulas novas deixam de ser enviadas."
      confirmLabel="Desconectar agenda"
      pending={disconnect.isPending}
      error={disconnect.error ? teacherErrorMessage(disconnect.error) : undefined}
      onConfirm={() => disconnect.mutateAsync()}
      trigger={
        <Button variant="ghost" size="sm" className="text-destructive">
          Desconectar
        </Button>
      }
    />
  );
}

'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { teacherErrorMessage } from '@/lib/errors';
import { lessonHref, type Lesson } from '@/lib/lessons';
import { dayOf, timeOf, toInstant } from '@/lib/time';
import { LessonTimeFields, lessonTimeShape, type LessonTimeValues } from './lesson-fields';
import { refreshLessons } from './queries';

const rescheduleSchema = z.object(lessonTimeShape);

type RescheduleProps = { lesson: Lesson; timeZone: string };

export function RescheduleSheet({ lesson, timeZone }: RescheduleProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="outline">Remarcar</Button>
      </SheetTrigger>
      <SheetContent className="w-full max-w-none sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Remarcar aula</SheetTitle>
          <SheetDescription>Os horários são os do seu fuso.</SheetDescription>
        </SheetHeader>
        <RescheduleForm lesson={lesson} timeZone={timeZone} onSaved={() => setIsOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

function toValues({ startsAt, durationMin, meetingUrl }: Lesson, timeZone: string) {
  return {
    day: dayOf(startsAt, timeZone),
    time: timeOf(startsAt, timeZone),
    durationMin: String(durationMin),
    meetingUrl: meetingUrl ?? '',
  };
}

function useReschedule({ lesson, timeZone, onSaved }: RescheduleProps & { onSaved: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ day, time, durationMin, meetingUrl }: LessonTimeValues) =>
      unwrap(
        api.PATCH('/teacher/lessons/{id}', {
          params: { path: { id: lesson.id } },
          body: {
            startsAt: toInstant(day, time, timeZone),
            durationMin: Number(durationMin),
            meetingUrl: meetingUrl || null,
          },
        }),
      ),
    onSuccess: async (saved) => {
      toast.success('Aula remarcada');
      onSaved();
      // The day is part of the address, and the lesson may have moved.
      router.replace(lessonHref(saved, timeZone));
      await refreshLessons(queryClient);
    },
  });
}

function RescheduleForm(props: RescheduleProps & { onSaved: () => void }) {
  const form = useForm<LessonTimeValues>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: toValues(props.lesson, props.timeZone),
  });
  const save = useReschedule(props);
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => save.mutateAsync(values).catch(() => undefined))}
        className="flex flex-1 flex-col"
      >
        <div className="grid gap-4 px-4">
          <FormError message={save.error ? teacherErrorMessage(save.error) : undefined} />
          <LessonTimeFields control={form.control} />
        </div>
        <SheetFooter className="sticky bottom-0 bg-popover">
          <SubmitButton pending={save.isPending} pendingLabel="Salvando…">
            Salvar horário
          </SubmitButton>
        </SheetFooter>
      </form>
    </Form>
  );
}

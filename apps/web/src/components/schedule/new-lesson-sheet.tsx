'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { SelectField } from '@/components/form/fields';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import {
  DEFAULT_DURATION_MIN,
  LessonTimeFields,
  lessonTimeShape,
  type LessonTimeValues,
} from '@/components/lessons/lesson-fields';
import { refreshLessons } from '@/components/lessons/queries';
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
import { CONTRACT_TYPE_LABELS } from '@/lib/contracts';
import { teacherErrorMessage } from '@/lib/errors';
import { toInstant } from '@/lib/time';

const lessonSchema = z.object({
  studentId: z.string().min(1, 'Escolha o aluno.'),
  contractId: z.string(),
  ...lessonTimeShape,
});

type NewLessonValues = z.infer<typeof lessonSchema>;

type NewLessonSheetProps = { timeZone: string; day: string };

export function NewLessonSheet({ timeZone, day }: NewLessonSheetProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button size="sm">
          <PlusIcon aria-hidden="true" />
          Nova aula
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full max-w-none sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Nova aula</SheetTitle>
          <SheetDescription>Uma aula avulsa, fora dos horários fixos.</SheetDescription>
        </SheetHeader>
        <NewLessonForm timeZone={timeZone} day={day} onCreated={() => setIsOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

function toBody({ studentId, contractId, ...values }: NewLessonValues, timeZone: string) {
  return {
    studentId,
    contractId: contractId || null,
    startsAt: toInstant(values.day, values.time, timeZone),
    durationMin: Number(values.durationMin),
    meetingUrl: values.meetingUrl || null,
  };
}

function NewLessonForm({
  timeZone,
  day,
  onCreated,
}: NewLessonSheetProps & { onCreated: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<NewLessonValues>({
    resolver: zodResolver(lessonSchema),
    defaultValues: {
      ...{ studentId: '', contractId: '', day },
      ...{ time: '', durationMin: DEFAULT_DURATION_MIN, meetingUrl: '' },
    },
  });
  const create = useMutation({
    mutationFn: (values: NewLessonValues) =>
      unwrap(api.POST('/teacher/lessons', { body: toBody(values, timeZone) })),
    onSuccess: async () => {
      toast.success('Aula marcada');
      await refreshLessons(queryClient);
      onCreated();
    },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => create.mutateAsync(values).catch(() => undefined))}
        className="flex flex-1 flex-col"
      >
        <div className="grid gap-4 px-4">
          <FormError message={create.error ? teacherErrorMessage(create.error) : undefined} />
          <StudentFields control={form.control} />
          <LessonTimeFields control={form.control as unknown as Control<LessonTimeValues>} />
        </div>
        <SheetFooter className="sticky bottom-0 bg-popover">
          <SubmitButton pending={create.isPending} pendingLabel="Marcando…">
            Marcar aula
          </SubmitButton>
        </SheetFooter>
      </form>
    </Form>
  );
}

function StudentFields({ control }: { control: Control<NewLessonValues> }) {
  const studentId = useWatch({ control, name: 'studentId' });
  const students = useQuery({
    queryKey: ['students', { status: 'active' }],
    queryFn: () =>
      unwrap(api.GET('/teacher/students', { params: { query: { status: 'active' } } })),
  });
  const contracts = useQuery({
    queryKey: ['contracts', studentId],
    enabled: Boolean(studentId),
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/contracts', { params: { path: { id: studentId } } })),
  });
  const active = contracts.data?.filter((contract) => contract.status === 'active') ?? [];
  return (
    <>
      <SelectField control={control} name="studentId" label="Aluno">
        <option value="">{students.isPending ? 'Carregando…' : 'Escolha'}</option>
        {students.data?.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      <SelectField
        control={control}
        name="contractId"
        label="Contrato"
        hint="Sem contrato, a aula não usa créditos nem gera cobrança."
      >
        <option value="">Sem contrato</option>
        {active.map(({ id, type }) => (
          <option key={id} value={id}>
            {CONTRACT_TYPE_LABELS[type]}
          </option>
        ))}
      </SelectField>
    </>
  );
}

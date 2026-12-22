'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useStudents } from '@/components/students/queries';
import { NativeSelect } from '@/components/ui/native-select';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { formatDateTime } from '@/lib/format';

type SelectProps = { value: string; onChange: (value: string) => void };

export function StudentSelect({ value, onChange }: SelectProps) {
  const students = useStudents('active');
  return (
    <label className="grid gap-1 text-label">
      Aluno (opcional)
      <NativeSelect value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Nenhum aluno</option>
        {students.data?.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

type LessonSelectProps = SelectProps & { studentId: string; timeZone: string };

export function LessonSelect({ studentId, timeZone, value, onChange }: LessonSelectProps) {
  const lessons = useQuery({
    queryKey: ['lesson-options', studentId],
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/timeline', { params: { path: { id: studentId } } })),
  });
  return (
    <label className="grid gap-1 text-label">
      Aula (opcional)
      <NativeSelect value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Nenhuma aula</option>
        {lessons.data?.items.map(({ lessonId, startsAt }) => (
          <option key={lessonId} value={lessonId}>
            {formatDateTime(startsAt, timeZone)}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

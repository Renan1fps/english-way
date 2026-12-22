'use client';

import * as React from 'react';
import type { Control } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '@/components/form/fields';

export const MAX_DURATION_MIN = 1440;
export const DEFAULT_DURATION_MIN = '60';

export const lessonTimeShape = {
  day: z.string().min(1, 'Informe a data.'),
  time: z.string().min(1, 'Informe o horário.'),
  durationMin: z
    .string()
    .refine(
      (value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_DURATION_MIN,
      'Informe a duração em minutos.',
    ),
  meetingUrl: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || z.url({ protocol: /^https?$/ }).safeParse(value).success,
      'Cole o link completo, começando com https://.',
    ),
};

export type LessonTimeValues = {
  day: string;
  time: string;
  durationMin: string;
  meetingUrl: string;
};

export function LessonTimeFields({ control }: { control: Control<LessonTimeValues> }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <TextField control={control} name="day" label="Data" type="date" />
        <TextField control={control} name="time" label="Horário" type="time" />
      </div>
      <TextField control={control} name="durationMin" label="Duração (min)" inputMode="numeric" />
      <TextField
        control={control}
        name="meetingUrl"
        label="Link da reunião (opcional)"
        type="url"
      />
    </>
  );
}

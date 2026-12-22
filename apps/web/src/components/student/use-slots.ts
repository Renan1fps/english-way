'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { addDays, dayKey } from '@/lib/format';

// The API searches at most this many days at a time.
export const SLOT_PERIOD_DAYS = 14;

type SlotsInput = { studentId: string; timeZone: string; periodStart?: string };

// Days are counted in the teacher's timezone, from today unless a later period was chosen.
export function useSlots({ studentId, timeZone, periodStart }: SlotsInput) {
  const today = dayKey(new Date().toISOString(), timeZone);
  const from = periodStart ?? today;
  const to = addDays(from, SLOT_PERIOD_DAYS - 1);
  const slots = useQuery({
    queryKey: ['makeup-slots', studentId, from],
    queryFn: () =>
      unwrap(
        api.GET('/student/enrollments/{sid}/makeup-slots', {
          params: { path: { sid: studentId }, query: { from, to } },
        }),
      ),
  });
  return { ...slots, from, today };
}

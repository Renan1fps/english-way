'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import type { StudentStatus } from '@/lib/students';

/** The students of a status, or every student the API lists by default. */
export function useStudents(status?: StudentStatus) {
  return useQuery({
    queryKey: ['students', { status }],
    queryFn: () => unwrap(api.GET('/teacher/students', { params: { query: { status } } })),
  });
}

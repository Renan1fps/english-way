'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError, unwrap } from '@/lib/api/errors';
import type { LessonLog } from '@/lib/lesson-log';

// A lesson with no log yet is an empty form, not an error.
async function fetchLog(id: string): Promise<LessonLog | null> {
  try {
    return await unwrap(api.GET('/teacher/lessons/{id}/log', { params: { path: { id } } }));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'LESSON_LOG_NOT_FOUND') return null;
    throw error;
  }
}

export function useLessonLog(lessonId: string, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['lesson-log', lessonId],
    queryFn: () => fetchLog(lessonId),
    enabled,
    gcTime: 0,
  });
}

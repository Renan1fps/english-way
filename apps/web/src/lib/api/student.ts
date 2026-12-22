import 'server-only';
import { notFound } from 'next/navigation';
import type { Enrollment, Me } from '@/lib/session';
import { ApiError, unwrap } from './errors';
import { getMe } from './me';
import { redirectToSignIn } from './sign-in';

export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) return redirectToSignIn();
  return me;
}

// Someone else's enrollment is as missing as one that does not exist.
export async function requireEnrollment(studentId: string): Promise<Enrollment> {
  const { enrollments } = await requireMe();
  const enrollment = enrollments.find((entry) => entry.studentId === studentId);
  if (!enrollment) notFound();
  return enrollment;
}

const NOT_FOUND = 404;

// For a resource named in the address: the API's 404 becomes the not found page.
export async function unwrapOrNotFound<Data>(request: Parameters<typeof unwrap<Data>>[0]) {
  try {
    return await unwrap(request);
  } catch (error) {
    if (error instanceof ApiError && error.status === NOT_FOUND) notFound();
    throw error;
  }
}

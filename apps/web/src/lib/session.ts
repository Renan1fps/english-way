export type Teacher = {
  id: string;
  displayName: string;
  timezone: string;
  subscriptionStatus: 'trialing' | 'active' | 'past_due' | 'canceled';
  trialEndsAt: string;
};

export type Enrollment = { studentId: string; teacherName: string; teacherTimezone: string };

// The OpenAPI document leaves these two parts of /auth/me untyped: other API modules fill them.
export type Me = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  teacher: Teacher | null;
  enrollments: Enrollment[];
};

export const SIGN_IN_PATH = '/entrar';

export function homeFor({ teacher }: Me): string {
  if (teacher) return '/app';
  return '/aluno';
}

// Where the proxy tells server components which page was asked for.
export const REQUEST_PATH_HEADER = 'x-th-path';

// Only used to resolve a relative path: a result on another origin was never a path of this app.
const PROBE_ORIGIN = 'http://same-origin.invalid';

/**
 * `value` as a path of this app to return to after signing in, or null. It is compared after
 * parsing, because `//host`, `/\host` and tabs all change the host.
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith('/')) return null;
  const url = new URL(value, PROBE_ORIGIN);
  const path = `${url.pathname}${url.search}${url.hash}`;
  const isForeign = url.origin !== PROBE_ORIGIN || path.startsWith('//');
  return isForeign || url.pathname.startsWith(SIGN_IN_PATH) ? null : path;
}

export function signInPath(next: unknown): string {
  const path = safeNextPath(next);
  return path ? `${SIGN_IN_PATH}?next=${encodeURIComponent(path)}` : SIGN_IN_PATH;
}

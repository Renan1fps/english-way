export type Teacher = {
  id: string;
  displayName: string;
  timezone: string;
  subscriptionStatus: 'trialing' | 'active' | 'past_due' | 'canceled';
  trialEndsAt: string;
};

export type Enrollment = { studentId: string; teacherName: string };

// The OpenAPI document leaves these two parts of /auth/me untyped: other API modules fill them.
export type Me = {
  id: string;
  name: string;
  email: string;
  teacher: Teacher | null;
  enrollments: Enrollment[];
};

export const SIGN_IN_PATH = '/entrar';

export function homeFor({ teacher, enrollments }: Me): string {
  if (teacher) return '/app';
  return enrollments.length > 1 ? '/aluno/escolher' : '/aluno';
}

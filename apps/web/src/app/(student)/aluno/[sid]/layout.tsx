import * as React from 'react';
import { StudentShell } from '@/components/layout/student-shell';
import { requireEnrollment } from '@/lib/api/student';

type LayoutProps = { children: React.ReactNode; params: Promise<{ sid: string }> };

export default async function EnrollmentLayout({ children, params }: Readonly<LayoutProps>) {
  const { sid } = await params;
  await requireEnrollment(sid);
  return <StudentShell studentId={sid}>{children}</StudentShell>;
}

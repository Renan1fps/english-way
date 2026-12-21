import * as React from 'react';
import { TeacherShell } from '@/components/layout/teacher-shell';

export default function TeacherLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <TeacherShell>{children}</TeacherShell>;
}

import * as React from 'react';
import type { Metadata } from 'next';
import { StudentList } from '@/components/students/student-list';

export const metadata: Metadata = { title: 'Alunos' };

export default function StudentsPage() {
  return <StudentList />;
}

import * as React from 'react';
import type { Metadata } from 'next';
import { EmptyState } from '@/components/states/states';
import { MaterialList } from '@/components/student/material-list';
import { unwrap } from '@/lib/api/errors';
import { createServerApiClient } from '@/lib/api/server';
import { requireEnrollment } from '@/lib/api/student';

export const metadata: Metadata = { title: 'Materiais' };

type PageProps = { params: Promise<{ sid: string }> };

export default async function StudentMaterialsPage({ params }: PageProps) {
  const { sid } = await params;
  const { teacherTimezone } = await requireEnrollment(sid);
  const client = await createServerApiClient();
  const materials = await unwrap(
    client.GET('/student/enrollments/{sid}/materials', { params: { path: { sid } } }),
  );
  return (
    <div className="grid gap-4">
      <h1 className="text-screen-title">Materiais</h1>
      {materials.length === 0 ? (
        <EmptyState message="Os arquivos e links que seu professor enviar aparecem aqui." />
      ) : (
        <MaterialList studentId={sid} materials={materials} timeZone={teacherTimezone} />
      )}
    </div>
  );
}

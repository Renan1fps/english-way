import * as React from 'react';
import type { Metadata } from 'next';
import { MaterialsPanel } from '@/components/materials/materials-panel';
import { getTeacherTimeZone } from '@/lib/teacher';

export const metadata: Metadata = { title: 'Materiais' };

export default async function MaterialsPage() {
  const timeZone = await getTeacherTimeZone();
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <h1 className="text-screen-title">Materiais</h1>
      <MaterialsPanel timeZone={timeZone} />
    </div>
  );
}

import * as React from 'react';
import { ListSkeleton } from '@/components/states/states';

// Shown while a screen that reads from the API on the server is on its way.
export default function TeacherLoading() {
  return (
    <div className="max-w-[720px]">
      <ListSkeleton label="Carregando" />
    </div>
  );
}

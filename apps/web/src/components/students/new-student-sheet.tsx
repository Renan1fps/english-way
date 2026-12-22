'use client';

import * as React from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormSheet } from '@/components/ui/form-sheet';
import { StudentForm } from './student-form';

export function NewStudentSheet() {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <FormSheet
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button size="sm">
          <PlusIcon aria-hidden="true" />
          Novo aluno
        </Button>
      }
      title="Novo aluno"
      description="Só o nome é obrigatório."
    >
      <StudentForm onCreated={() => setIsOpen(false)} />
    </FormSheet>
  );
}

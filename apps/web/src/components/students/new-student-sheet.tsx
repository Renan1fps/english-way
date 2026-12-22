'use client';

import * as React from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { StudentForm } from './student-form';

export function NewStudentSheet() {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button size="sm">
          <PlusIcon aria-hidden="true" />
          Novo aluno
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full max-w-none sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Novo aluno</SheetTitle>
          <SheetDescription>Só o nome é obrigatório.</SheetDescription>
        </SheetHeader>
        <StudentForm onCreated={() => setIsOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

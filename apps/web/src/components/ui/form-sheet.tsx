'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

type FormSheetProps = {
  open: boolean;
  // Also how a form closes itself once saved, which asks nothing.
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactElement;
  title: string;
  description: string;
  children: React.ReactNode;
};

/** A sheet with a form: once something was typed, closing it asks before throwing it away. */
export function FormSheet(props: FormSheetProps) {
  const { open, onOpenChange, trigger, title, description, children } = props;
  const [isDirty, setIsDirty] = React.useState(false);
  const [isAsking, setIsAsking] = React.useState(false);
  const change = (next: boolean) => {
    if (!next && isDirty) return setIsAsking(true);
    setIsDirty(false);
    onOpenChange(next);
  };
  const discard = () => {
    setIsAsking(false);
    setIsDirty(false);
    onOpenChange(false);
  };
  return (
    <Sheet open={open} onOpenChange={change}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        className="w-full max-w-none sm:max-w-md"
        onChangeCapture={() => setIsDirty(true)}
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        {children}
        <DiscardDialog open={isAsking} onKeep={() => setIsAsking(false)} onDiscard={discard} />
      </SheetContent>
    </Sheet>
  );
}

type DiscardDialogProps = { open: boolean; onKeep: () => void; onDiscard: () => void };

function DiscardDialog({ open, onKeep, onDiscard }: DiscardDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onKeep}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Descartar o que você preencheu?</DialogTitle>
          <DialogDescription>Ao fechar, o que foi digitado aqui se perde.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onKeep}>
            Continuar preenchendo
          </Button>
          <Button variant="destructive" onClick={onDiscard}>
            Descartar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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

type BookingDialogProps = {
  // The dialog is open while there is a chosen time.
  when?: string;
  durationMin?: number;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function BookingDialog(props: BookingDialogProps) {
  const { when, durationMin, isPending, onConfirm, onClose } = props;
  return (
    <Dialog open={Boolean(when)} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {when && (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marcar reposição?</DialogTitle>
            <DialogDescription>
              {when}, com {durationMin} minutos.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Escolher outro
            </Button>
            <Button disabled={isPending} onClick={onConfirm}>
              {isPending ? 'Marcando…' : 'Marcar reposição'}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

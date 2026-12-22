'use client';

import * as React from 'react';
import { CopyIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// Without clipboard access the code is shown, so it can still be copied by hand.
export function PixButton({ code }: { code: string }) {
  const [isShown, setIsShown] = React.useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Código Pix copiado');
    } catch {
      setIsShown(true);
      toast.error('Não foi possível copiar. Selecione o código e copie.');
    }
  };
  return (
    <>
      <Button variant="outline" onClick={() => void copy()}>
        <CopyIcon aria-hidden="true" />
        Copiar Pix copia e cola
      </Button>
      {isShown && (
        <Input
          readOnly
          aria-label="Código Pix"
          value={code}
          onFocus={(event) => event.target.select()}
        />
      )}
    </>
  );
}

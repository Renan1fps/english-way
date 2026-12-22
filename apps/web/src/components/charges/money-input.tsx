import * as React from 'react';
import { Input } from '@/components/ui/input';
import { maskBRL } from '@/lib/money';

type MoneyInputProps = Omit<React.ComponentProps<typeof Input>, 'onChange'> & {
  onChange?: (masked: string) => void;
};

/** An amount in reais, filled from the cents up, as payment apps do. */
export function MoneyInput({ onChange, ...props }: MoneyInputProps) {
  return (
    <Input
      inputMode="numeric"
      autoComplete="off"
      placeholder="0,00"
      {...props}
      onChange={(event) => onChange?.(maskBRL(event.target.value))}
    />
  );
}

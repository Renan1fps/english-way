'use client';

import * as React from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';

type FieldProps<Values extends FieldValues> = {
  control: Control<Values, unknown, Values>;
  name: FieldPath<Values>;
  label: string;
  hint?: string;
};

type TextFieldProps<Values extends FieldValues> = FieldProps<Values> &
  Omit<React.ComponentProps<typeof Input>, 'name'>;

export function TextField<Values extends FieldValues>(props: TextFieldProps<Values>) {
  const { control, name, label, hint, ...input } = props;
  return (
    <FieldShell control={control} name={name} label={label} hint={hint}>
      <Input {...input} />
    </FieldShell>
  );
}

export function TextareaField<Values extends FieldValues>(props: FieldProps<Values>) {
  return (
    <FieldShell {...props}>
      <Textarea />
    </FieldShell>
  );
}

type SelectFieldProps<Values extends FieldValues> = FieldProps<Values> & {
  children: React.ReactNode;
};

export function SelectField<Values extends FieldValues>(props: SelectFieldProps<Values>) {
  const { children, ...field } = props;
  return (
    <FieldShell {...field}>
      <NativeSelect>{children}</NativeSelect>
    </FieldShell>
  );
}

type FieldShellProps<Values extends FieldValues> = FieldProps<Values> & {
  children: React.ReactElement;
};

// Label above, the control bound to the form, then the hint and the error.
export function FieldShell<Values extends FieldValues>(props: FieldShellProps<Values>) {
  const { control, name, label, hint, children } = props;
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>{React.cloneElement(children, field)}</FormControl>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

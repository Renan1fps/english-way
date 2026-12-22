import * as React from 'react';
import { NativeSelect } from '@/components/ui/native-select';
import { choicesFor, POLICY_FIELDS, type PolicyField, type PolicyValue } from '@/lib/policy';
import type { Override } from './policy-override';

type OverrideFieldProps = {
  field: PolicyField;
  defaultValue: PolicyValue;
  override: Override;
  onChange: (override: Override) => void;
};

export function OverrideField({ field, defaultValue, override, onChange }: OverrideFieldProps) {
  const { label, describe } = POLICY_FIELDS[field];
  const usesDefault = override[field] === undefined;
  const value = usesDefault ? defaultValue : (override[field] as PolicyValue);
  const choices = choicesFor(field, value);
  const set = (next: PolicyValue) => onChange({ ...override, [field]: next });
  const toggle = (useDefault: boolean) => {
    if (!useDefault) return set(defaultValue);
    const rest = { ...override };
    delete rest[field];
    onChange(rest);
  };
  return (
    <fieldset className="grid gap-2 py-4">
      <legend className="float-left mb-2 w-full font-medium">{label}</legend>
      <p className="text-label text-muted-foreground">Padrão: {describe(defaultValue)}</p>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-blue"
          checked={usesDefault}
          onChange={(event) => toggle(event.target.checked)}
        />
        Usar padrão
      </label>
      {!usesDefault && (
        <NativeSelect
          aria-label={`${label} para este aluno`}
          value={choices.indexOf(value)}
          onChange={(event) => set(choices[Number(event.target.value)] as PolicyValue)}
        >
          {choices.map((choice, index) => (
            <option key={String(choice)} value={index}>
              {describe(choice)}
            </option>
          ))}
        </NativeSelect>
      )}
    </fieldset>
  );
}

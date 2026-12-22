import * as React from 'react';
import { ChevronDownIcon } from 'lucide-react';
import {
  choicesFor,
  POLICY_FIELDS,
  type Policy,
  type PolicyField,
  type PolicyValue,
  type Segment,
} from '@/lib/policy';

type RuleSentenceProps = {
  segments: Segment[];
  policy: Policy;
  onChange: (field: PolicyField, value: PolicyValue) => void;
};

// DESIGN.md's rule sentence: the policy written out, each value a pill that opens its options.
export function RuleSentence({ segments, policy, onChange }: RuleSentenceProps) {
  return (
    <p className="text-title leading-[2.8]">
      {segments.map((segment) => {
        if (typeof segment === 'string') return segment;
        const { field, text } = segment;
        return (
          <RulePill
            key={field}
            field={field}
            text={text}
            value={policy[field]}
            onChange={onChange}
          />
        );
      })}
    </p>
  );
}

type RulePillProps = {
  field: PolicyField;
  text: string;
  value: PolicyValue;
  onChange: RuleSentenceProps['onChange'];
};

// The platform's list, invisible over the pill, so the pill can wrap like the rest of the text.
function RulePill({ field, text, value, onChange }: RulePillProps) {
  const { label, describe } = POLICY_FIELDS[field];
  const choices = choicesFor(field, value);
  return (
    <span className="relative inline-block min-h-11 rounded-control bg-blue-pale px-3 py-2.5 align-middle leading-6 text-blue-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-blue">
      <span aria-hidden="true">
        {text}
        <ChevronDownIcon className="ml-1 inline size-4 align-middle" />
      </span>
      <select
        aria-label={label}
        className="absolute inset-0 size-full cursor-pointer appearance-none text-body opacity-0"
        value={choices.indexOf(value)}
        onChange={(event) => onChange(field, choices[Number(event.target.value)] as PolicyValue)}
      >
        {choices.map((choice, index) => (
          <option key={String(choice)} value={index}>
            {describe(choice)}
          </option>
        ))}
      </select>
    </span>
  );
}

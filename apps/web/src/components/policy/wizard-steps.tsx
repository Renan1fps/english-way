import * as React from 'react';
import { CircleCheckIcon, CircleIcon } from 'lucide-react';
import {
  PRESETS,
  ruleSentences,
  samePolicy,
  TEACHER_CANCEL_SENTENCE,
  type Policy,
  type RuleKey,
} from '@/lib/policy';
import { RuleSentence } from './rule-sentence';

type StepProps = { policy: Policy; onChange: (policy: Policy) => void };

function PresetStep({ policy, onChange }: StepProps) {
  return (
    <div role="group" aria-label="Modelos" className="grid gap-2">
      {PRESETS.map((preset) => {
        const isChosen = samePolicy(preset.policy, policy);
        const Icon = isChosen ? CircleCheckIcon : CircleIcon;
        return (
          <button
            key={preset.name}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChange(preset.policy)}
            className="flex cursor-pointer items-start gap-3 rounded-card border bg-card p-4 text-left aria-pressed:border-primary aria-pressed:bg-blue-pale"
          >
            <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
            <span className="grid gap-1">
              <span className="font-medium">{preset.name}</span>
              <span className="text-label text-muted-foreground">{preset.summary}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Rules({ policy, onChange, rules }: StepProps & { rules: RuleKey[] }) {
  const sentences = ruleSentences(policy);
  return (
    <div className="grid gap-4">
      {rules.map((rule) => (
        <RuleSentence
          key={rule}
          segments={sentences[rule]}
          policy={policy}
          onChange={(field, value) => onChange({ ...policy, [field]: value })}
        />
      ))}
    </div>
  );
}

function ReviewStep(props: StepProps) {
  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground">Toque em um valor para mudar antes de salvar.</p>
      <Rules {...props} rules={['cancellation', 'allowance', 'expiry', 'pack']} />
      <p className="text-title">{TEACHER_CANCEL_SENTENCE}</p>
    </div>
  );
}

export const WIZARD_STEPS: { title: string; Content: (props: StepProps) => React.ReactNode }[] = [
  { title: 'Comece por um modelo', Content: PresetStep },
  {
    title: 'Cancelamento',
    Content: (props) => <Rules {...props} rules={['cancellation']} />,
  },
  {
    title: 'Reposição',
    Content: (props) => <Rules {...props} rules={['allowance', 'expiry']} />,
  },
  { title: 'Pacotes de aulas', Content: (props) => <Rules {...props} rules={['pack']} /> },
  { title: 'Revisão', Content: ReviewStep },
];

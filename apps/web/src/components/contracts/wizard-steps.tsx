import * as React from 'react';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  COLLECTION_LABELS,
  CONTRACT_TYPE_LABELS,
  MAX_BILLING_DAY,
  priceLabel,
  slotLabel,
  toContractBody,
  type ContractDraft,
  type ContractType,
  type DraftErrors,
  type WizardStep,
} from '@/lib/contracts';
import { shortDate } from '@/lib/time';
import { SlotsEditor } from './slots-editor';

export type StepProps = {
  draft: ContractDraft;
  errors: DraftErrors;
  onChange: (changes: Partial<ContractDraft>) => void;
  // An existing contract keeps its type, pack size and start.
  isEditing?: boolean;
};

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactElement<Record<string, unknown>>;
};

function Field({ label, error, hint, children }: FieldProps) {
  const id = React.useId();
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-label">
        {label}
      </label>
      {React.cloneElement(children, {
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': error || hint ? `${id}-note` : undefined,
      })}
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={error ? 'text-label text-destructive' : 'text-label text-muted-foreground'}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}

const TYPE_HINTS: Record<ContractType, string> = {
  monthly: 'Um valor fixo por mês, com horários que se repetem.',
  pack: 'O aluno compra um número de aulas e usa os créditos.',
  per_lesson: 'Cada aula dada é cobrada.',
};

function TypeStep({ draft, onChange }: StepProps) {
  return (
    <fieldset className="grid gap-2">
      <legend className="sr-only">Tipo de contrato</legend>
      {(Object.keys(TYPE_HINTS) as ContractType[]).map((type) => (
        <label
          key={type}
          className="flex cursor-pointer items-start gap-3 rounded-card border p-4 has-checked:border-primary has-checked:bg-blue-pale"
        >
          <input
            type="radio"
            name="type"
            className="mt-1 size-5 shrink-0 accent-blue"
            checked={draft.type === type}
            onChange={() => onChange({ type })}
          />
          <span className="grid">
            <span className="font-medium">{CONTRACT_TYPE_LABELS[type]}</span>
            <span className="text-label text-muted-foreground">{TYPE_HINTS[type]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

const PRICE_LABELS: Record<ContractType, string> = {
  monthly: 'Valor por mês (R$)',
  pack: 'Valor do pacote (R$)',
  per_lesson: 'Valor por aula (R$)',
};

function PriceStep({ draft, errors, onChange, isEditing }: StepProps) {
  return (
    <>
      <Field label={PRICE_LABELS[draft.type]} error={errors.price}>
        <Input
          inputMode="decimal"
          value={draft.price}
          onChange={(event) => onChange({ price: event.target.value })}
        />
      </Field>
      {draft.type === 'pack' && !isEditing && (
        <Field label="Aulas no pacote" error={errors.lessonsPerPack}>
          <Input
            inputMode="numeric"
            value={draft.lessonsPerPack}
            onChange={(event) => onChange({ lessonsPerPack: event.target.value })}
          />
        </Field>
      )}
    </>
  );
}

function SlotsStep({ draft, errors, onChange }: StepProps) {
  return (
    <>
      <p className="text-body text-muted-foreground">
        {draft.type === 'monthly'
          ? 'As aulas destes horários entram sozinhas na agenda.'
          : 'Opcional. Com horários fixos, as aulas entram sozinhas na agenda.'}
      </p>
      <SlotsEditor slots={draft.slots} onChange={(slots) => onChange({ slots })} />
      {errors.slots && (
        <p role="alert" className="text-label text-destructive">
          {errors.slots}
        </p>
      )}
    </>
  );
}

function BillingStep({ draft, errors, onChange }: StepProps) {
  return (
    <>
      {draft.type === 'monthly' && (
        <Field
          label="Dia de vencimento"
          hint={`De 1 a ${MAX_BILLING_DAY}.`}
          error={errors.billingDay}
        >
          <Input
            inputMode="numeric"
            value={draft.billingDay}
            onChange={(event) => onChange({ billingDay: event.target.value })}
          />
        </Field>
      )}
      <Field label="Forma de cobrança">
        <NativeSelect
          value={draft.collectionMode}
          onChange={(event) =>
            onChange({ collectionMode: event.target.value as ContractDraft['collectionMode'] })
          }
        >
          {Object.entries(COLLECTION_LABELS).map(([mode, label]) => (
            <option key={mode} value={mode}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </>
  );
}

function PeriodStep({ draft, errors, onChange, isEditing }: StepProps) {
  return (
    <>
      {!isEditing && (
        <Field label="Início" error={errors.startsOn}>
          <Input
            type="date"
            value={draft.startsOn}
            onChange={(event) => onChange({ startsOn: event.target.value })}
          />
        </Field>
      )}
      <Field label="Fim (opcional)" error={errors.endsOn}>
        <Input
          type="date"
          value={draft.endsOn}
          onChange={(event) => onChange({ endsOn: event.target.value })}
        />
      </Field>
      <Field label="Link da reunião (opcional)" error={errors.meetingUrl}>
        <Input
          type="url"
          value={draft.meetingUrl}
          onChange={(event) => onChange({ meetingUrl: event.target.value })}
        />
      </Field>
    </>
  );
}

function ReviewStep({ draft }: StepProps) {
  const body = toContractBody(draft);
  const rows = [
    ['Tipo', CONTRACT_TYPE_LABELS[draft.type]],
    ['Valor', priceLabel(draft.type, body.priceCents, body.lessonsPerPack ?? null)],
    ['Horários', draft.slots.map(slotLabel).join(', ') || 'Sem horários fixos'],
    ['Vencimento', body.billingDay ? `Todo dia ${body.billingDay}` : null],
    ['Cobrança', COLLECTION_LABELS[draft.collectionMode]],
    ['Início', shortDate(draft.startsOn)],
    ['Fim', draft.endsOn ? shortDate(draft.endsOn) : 'Sem data de fim'],
    ['Link', body.defaultMeetingUrl],
  ];
  return (
    <dl className="grid gap-3">
      {rows.map(
        ([label, value]) =>
          value && (
            <div key={label} className="grid gap-0.5">
              <dt className="text-label text-muted-foreground">{label}</dt>
              <dd className="[overflow-wrap:anywhere]">{value}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

export const STEPS: Record<WizardStep, { title: string; Step: React.ComponentType<StepProps> }> = {
  type: { title: 'Tipo de contrato', Step: TypeStep },
  price: { title: 'Preço', Step: PriceStep },
  slots: { title: 'Horários fixos', Step: SlotsStep },
  billing: { title: 'Cobrança', Step: BillingStep },
  period: { title: 'Início e fim', Step: PeriodStep },
  review: { title: 'Revisão', Step: ReviewStep },
};

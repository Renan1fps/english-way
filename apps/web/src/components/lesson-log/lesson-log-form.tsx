'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDownIcon, LockIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormActions, FormError, SubmitButton } from '@/components/form/form-parts';
import { refreshLessons, warnNoCredits } from '@/components/lessons/queries';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import {
  clearDraft,
  readDraft,
  recordSaveTime,
  toBody,
  toDraft,
  writeDraft,
  type ItemKind,
  type LessonLog,
  type LogDraft,
} from '@/lib/lesson-log';
import { ItemSection } from './item-list';
import { ShareToggle } from './share-toggle';

const TOPIC_MAX_LENGTH = 500;
const NOTES_MAX_LENGTH = 4000;

/**
 * The draft, saved to this browser on every change until the log is saved. A draft typed over an
 * older version of the log is only offered, so that it cannot overwrite the newer one unnoticed.
 */
function useLogDraft(lessonId: string, saved: LessonLog | null) {
  const savedAt = saved?.updatedAt ?? null;
  const [stored] = React.useState(() => readDraft(lessonId));
  const isCurrent = stored?.savedAt === savedAt;
  const [isRestored, setIsRestored] = React.useState(Boolean(stored && isCurrent));
  const [older, setOlder] = React.useState(() => (stored && !isCurrent ? stored.draft : null));
  const [draft, setDraft] = React.useState(() =>
    stored && isCurrent ? stored.draft : toDraft(saved),
  );
  const update = (change: (current: LogDraft) => LogDraft) =>
    setDraft((current) => {
      const next = change(current);
      writeDraft(lessonId, { savedAt, draft: next });
      return next;
    });
  const discard = () => {
    clearDraft(lessonId);
    setIsRestored(false);
    setDraft(toDraft(saved));
  };
  const useOlder = () => {
    if (!older) return;
    update(() => older);
    setOlder(null);
    setIsRestored(true);
  };
  const dropOlder = () => {
    // What was typed since the screen opened is stored over the older draft, and stays.
    if (readDraft(lessonId)?.savedAt !== savedAt) clearDraft(lessonId);
    setOlder(null);
  };
  return { draft, update, discard, isRestored, hasOlder: older !== null, useOlder, dropOlder };
}

type SaveOptions = { lessonId: string; onSaved: () => void };

function useSaveLog({ lessonId, onSaved }: SaveOptions) {
  const queryClient = useQueryClient();
  const [openedAt] = React.useState(() => performance.now());
  return useMutation({
    mutationFn: (draft: LogDraft) =>
      unwrap(
        api.PUT('/teacher/lessons/{id}/log', {
          params: { path: { id: lessonId } },
          body: toBody(draft),
        }),
      ),
    onSuccess: async (log) => {
      recordSaveTime(lessonId, Math.round(performance.now() - openedAt));
      clearDraft(lessonId);
      queryClient.setQueryData(['lesson-log', lessonId], log);
      toast.success('Aula salva');
      warnNoCredits(log.warnings);
      onSaved();
      // Saving the log of an ended lesson completes it.
      await refreshLessons(queryClient);
    },
  });
}

type LessonLogFormProps = { lessonId: string; saved: LessonLog | null; onSaved: () => void };

export function LessonLogForm({ lessonId, saved, onSaved }: LessonLogFormProps) {
  const log = useLogDraft(lessonId, saved);
  const { draft, update } = log;
  const save = useSaveLog({ lessonId, onSaved });
  const set = <Field extends keyof LogDraft>(field: Field, value: LogDraft[Field]) =>
    update((current) => ({ ...current, [field]: value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!save.isPending) save.mutate(draft);
  };
  // Enter never saves by accident from a single-line box; Ctrl or Cmd with Enter saves from any.
  const onKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter') return;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      event.currentTarget.requestSubmit();
    } else if (event.target instanceof HTMLInputElement) {
      event.preventDefault();
    }
  };
  const itemSection = (kind: ItemKind) => (
    <ItemSection
      kind={kind}
      items={draft.items}
      entry={draft.entries[kind]}
      onEntry={(entry) =>
        update((current) => ({ ...current, entries: { ...current.entries, [kind]: entry } }))
      }
      onItems={(change) => update((current) => ({ ...current, items: change(current.items) }))}
    />
  );
  return (
    <form onSubmit={submit} onKeyDown={onKeyDown} className="grid grid-cols-1 gap-6">
      {log.isRestored && (
        <DraftNotice message="Recuperamos o que você tinha digitado.">
          <Button type="button" variant="ghost" size="sm" onClick={log.discard}>
            Descartar rascunho
          </Button>
        </DraftNotice>
      )}
      {log.hasOlder && (
        <DraftNotice message="Há um rascunho neste aparelho, digitado antes da última versão salva. Abaixo está a versão salva.">
          <Button type="button" variant="outline" size="sm" onClick={log.useOlder}>
            Usar o rascunho
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={log.dropOlder}>
            Descartar rascunho
          </Button>
        </DraftNotice>
      )}
      <div className="grid gap-2">
        <Label htmlFor="topic">Tópico da aula</Label>
        <Input
          id="topic"
          autoFocus
          maxLength={TOPIC_MAX_LENGTH}
          value={draft.topic}
          onChange={(event) => set('topic', event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="homework">Lição de casa</Label>
        <Textarea
          id="homework"
          rows={2}
          className="min-h-20"
          maxLength={NOTES_MAX_LENGTH}
          value={draft.homework}
          onChange={(event) => set('homework', event.target.value)}
        />
        <ShareToggle
          shared={draft.homeworkShared}
          subject="a lição de casa"
          onChange={(shared) => set('homeworkShared', shared)}
        />
      </div>
      {itemSection('vocabulary')}
      {itemSection('error')}
      <div className="grid gap-2">
        <Label htmlFor="notes-shared">Notas para o aluno</Label>
        <Textarea
          id="notes-shared"
          maxLength={NOTES_MAX_LENGTH}
          value={draft.notesShared}
          onChange={(event) => set('notesShared', event.target.value)}
        />
      </div>
      <PrivateNotes
        key={String(log.isRestored)}
        value={draft.notesPrivate}
        onChange={(value) => set('notesPrivate', value)}
      />
      <FormError message={save.error ? errorMessage(save.error) : undefined} />
      <FormActions>
        <SubmitButton pending={save.isPending} pendingLabel="Salvando…">
          Salvar aula
        </SubmitButton>
      </FormActions>
    </form>
  );
}

function DraftNotice({ message, children }: { message: string; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-card border bg-white py-2 pr-2 pl-4"
    >
      <p className="text-label">{message}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

type PrivateNotesProps = { value: string; onChange: (value: string) => void };

// Closed by default, and open when there is something in it.
function PrivateNotes({ value, onChange }: PrivateNotesProps) {
  const [startsOpen] = React.useState(() => value !== '');
  return (
    <details open={startsOpen} className="group grid gap-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-label">
        <LockIcon aria-hidden="true" className="size-4" />
        Notas privadas (só você vê)
        <ChevronDownIcon aria-hidden="true" className="size-4 group-open:rotate-180" />
      </summary>
      <Textarea
        aria-label="Notas privadas"
        maxLength={NOTES_MAX_LENGTH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </details>
  );
}

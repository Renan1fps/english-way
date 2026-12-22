'use client';

import * as React from 'react';
import { PlusIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  EMPTY_ENTRY,
  MAX_ITEMS,
  newItem,
  type DraftItem,
  type Entry,
  type ItemKind,
} from '@/lib/lesson-log';
import { cn } from '@/lib/utils';
import { ShareToggle } from './share-toggle';

const ITEM_MAX_LENGTH = 500;

type FieldCopy = { title: string; content: string; correction: string; add: string };

const COPY: Record<ItemKind, FieldCopy> = {
  vocabulary: {
    title: 'Vocabulário',
    content: 'Palavra ou expressão',
    correction: 'Tradução ou observação (opcional)',
    add: 'Adicionar palavra',
  },
  error: {
    title: 'Erros',
    content: 'O que o aluno disse',
    correction: 'Como corrigir',
    add: 'Adicionar erro',
  },
};

type ItemSectionProps = {
  kind: ItemKind;
  items: DraftItem[];
  entry: Entry;
  onEntry: (entry: Entry) => void;
  onItems: (change: (items: DraftItem[]) => DraftItem[]) => void;
};

export function ItemSection({ kind, items, entry, onEntry, onItems }: ItemSectionProps) {
  const copy = COPY[kind];
  const ofKind = items.filter((item) => item.kind === kind);
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 text-title">{copy.title}</legend>
      <EntryRow
        kind={kind}
        entry={entry}
        isFull={items.length >= MAX_ITEMS}
        onEntry={onEntry}
        onAdd={() => {
          onItems((current) => [...current, newItem(kind, entry)]);
          onEntry(EMPTY_ENTRY);
        }}
      />
      {ofKind.length > 0 && (
        <ul aria-label={copy.title} className="flex flex-wrap gap-2">
          {ofKind.map((item) => (
            <Chip key={item.key} item={item} onItems={onItems} />
          ))}
        </ul>
      )}
    </fieldset>
  );
}

type EntryRowProps = {
  kind: ItemKind;
  entry: Entry;
  isFull: boolean;
  onEntry: (entry: Entry) => void;
  onAdd: () => void;
};

// Enter in either box adds the item and goes back to the first one, ready for the next.
function EntryRow({ kind, entry, isFull, onEntry, onAdd }: EntryRowProps) {
  const copy = COPY[kind];
  const first = React.useRef<HTMLInputElement>(null);
  const add = () => {
    if (!entry.content.trim() || isFull) return;
    onAdd();
    first.current?.focus();
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter' || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    add();
  };
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <Input
        ref={first}
        lang="en"
        aria-label={copy.content}
        placeholder={copy.content}
        maxLength={ITEM_MAX_LENGTH}
        value={entry.content}
        onChange={(event) => onEntry({ ...entry, content: event.target.value })}
        onKeyDown={onKeyDown}
      />
      <Input
        lang={kind === 'error' ? 'en' : undefined}
        aria-label={copy.correction}
        placeholder={copy.correction}
        maxLength={ITEM_MAX_LENGTH}
        value={entry.correction}
        onChange={(event) => onEntry({ ...entry, correction: event.target.value })}
        onKeyDown={onKeyDown}
      />
      <Button type="button" variant="outline" aria-label={copy.add} onClick={add}>
        <PlusIcon aria-hidden="true" />
        <span aria-hidden="true">Adicionar</span>
      </Button>
    </div>
  );
}

function ItemText({ item }: { item: DraftItem }) {
  const { kind, content, correction } = item;
  if (kind === 'error' && correction) {
    return (
      <span lang="en" className="min-w-0 break-words">
        <del className="text-muted-foreground">{content}</del>{' '}
        <ins className="font-semibold no-underline">{correction}</ins>
      </span>
    );
  }
  return (
    <span className="min-w-0 break-words">
      <span lang="en" className="font-medium">
        {content}
      </span>
      {correction && <span className="text-muted-foreground"> · {correction}</span>}
    </span>
  );
}

function Chip({ item, onItems }: { item: DraftItem; onItems: ItemSectionProps['onItems'] }) {
  const { key, content, shared } = item;
  const share = (next: boolean) =>
    onItems((items) => items.map((each) => (each.key === key ? { ...each, shared: next } : each)));
  return (
    <li
      className={cn(
        'flex max-w-full items-center gap-1 rounded-card border py-0.5 pr-0.5 pl-3',
        shared ? 'border-transparent bg-blue-pale' : 'border-dashed border-field-line bg-white',
      )}
    >
      <span className="min-w-0 flex-1 py-2">
        <ItemText item={item} />
      </span>
      <ShareToggle shared={shared} subject={content} onChange={share} />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remover ${content}`}
        onClick={() => onItems((items) => items.filter((each) => each.key !== key))}
      >
        <XIcon aria-hidden="true" />
      </Button>
    </li>
  );
}

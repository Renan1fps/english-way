import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { SharedLog } from '@/lib/student';

type Item = SharedLog['items'][number];

// The sentence as the student said it, struck through, and the corrected one below (DESIGN.md).
export function Correction({ content, correction }: Pick<Item, 'content' | 'correction'>) {
  return (
    <p lang="en" className="grid gap-1 wrap-anywhere">
      {correction ? (
        <>
          <del className="text-muted-foreground">{content}</del>
          <ins className="font-semibold no-underline">{correction}</ins>
        </>
      ) : (
        content
      )}
    </p>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-title">{title}</h2>
      {children}
    </section>
  );
}

export function LessonSummary({ log }: { log: SharedLog }) {
  const ofKind = (kind: Item['kind']) => log.items.filter((item) => item.kind === kind);
  const words = ofKind('vocabulary');
  const corrections = ofKind('error');
  const topics = ofKind('topic');
  return (
    <Card className="gap-5">
      {(log.topic || topics.length > 0) && (
        <Block title="Assunto">
          {log.topic && <p className="wrap-anywhere">{log.topic}</p>}
          {topics.map((item, index) => (
            <p key={index} className="wrap-anywhere">
              {item.content}
            </p>
          ))}
        </Block>
      )}
      {log.homework && (
        <Block title="Lição de casa">
          <p className="whitespace-pre-line wrap-anywhere">{log.homework}</p>
        </Block>
      )}
      {words.length > 0 && (
        <Block title="Vocabulário">
          <ul className="flex flex-wrap gap-2">
            {words.map((item, index) => (
              <li key={index}>
                <Badge variant="accent" className="whitespace-normal wrap-anywhere">
                  <span lang="en">{item.content}</span>
                  {item.correction && <span>: {item.correction}</span>}
                </Badge>
              </li>
            ))}
          </ul>
        </Block>
      )}
      {corrections.length > 0 && (
        <Block title="Correções">
          {corrections.map((item, index) => (
            <Correction key={index} {...item} />
          ))}
        </Block>
      )}
      {log.notesShared && (
        <Block title="Recado do professor">
          <p className="whitespace-pre-line wrap-anywhere">{log.notesShared}</p>
        </Block>
      )}
    </Card>
  );
}

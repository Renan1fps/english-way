import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { LessonSummary } from './lesson.mapper';

/**
 * What other modules may react to, such as calendar sync and notifications. Each call runs inside
 * the transaction of the change: enqueue with `tx`, and a rejection rolls the change back.
 */
export interface LessonEvents {
  onScheduled(lesson: LessonSummary, tx: EntityManager): void | Promise<void>;
  onRescheduled(lesson: LessonSummary, tx: EntityManager): void | Promise<void>;
  /** Also for a lesson deleted because its contract no longer calls for it. */
  onCanceled(lesson: LessonSummary, tx: EntityManager): void | Promise<void>;
}

/** Register listeners from `onModuleInit`. With none, every event is a no-op. */
@Injectable()
export class LessonHooks implements LessonEvents {
  private readonly listeners: Partial<LessonEvents>[] = [];

  register(listener: Partial<LessonEvents>): void {
    this.listeners.push(listener);
  }

  async onScheduled(lesson: LessonSummary, tx: EntityManager): Promise<void> {
    for (const listener of this.listeners) await listener.onScheduled?.(lesson, tx);
  }

  async onRescheduled(lesson: LessonSummary, tx: EntityManager): Promise<void> {
    for (const listener of this.listeners) await listener.onRescheduled?.(lesson, tx);
  }

  async onCanceled(lesson: LessonSummary, tx: EntityManager): Promise<void> {
    for (const listener of this.listeners) await listener.onCanceled?.(lesson, tx);
  }
}

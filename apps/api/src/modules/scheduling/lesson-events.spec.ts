import type { EntityManager } from 'typeorm';
import { mock } from 'jest-mock-extended';
import { LessonHooks } from './lesson-events';
import type { LessonEvents } from './lesson-events';
import type { LessonSummary } from './lesson.mapper';

const lesson = mock<LessonSummary>();
const tx = mock<EntityManager>();

describe('LessonHooks', () => {
  test.each(['onScheduled', 'onRescheduled', 'onCanceled'] as const)(
    'Deve repassar %s a quem se registrou e ignorar quem não trata o evento',
    async (event) => {
      const hooks = new LessonHooks();
      const listener = mock<LessonEvents>();
      hooks.register(listener);
      hooks.register({});
      await hooks[event](lesson, tx);
      expect(listener[event]).toHaveBeenCalledWith(lesson, tx);
    },
  );

  test('Não deve fazer nada sem ninguém registrado', async () => {
    await expect(new LessonHooks().onScheduled(lesson, tx)).resolves.toBeUndefined();
  });
});

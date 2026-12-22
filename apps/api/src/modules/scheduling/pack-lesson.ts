import type { EntityManager } from 'typeorm';
import { ProblemException } from '../../common/errors';
import type { ContractsService } from '../contracts';
import type { LessonSummary } from './lesson.mapper';

/**
 * Takes the credit of a lesson of a pack contract, once. Returns false when none is left, which
 * does not stop what happened to the lesson from being recorded.
 */
export async function takePackCredit(
  contracts: ContractsService,
  { teacherId, studentId, contractId, id, startsAt }: LessonSummary,
  tx: EntityManager,
): Promise<boolean> {
  const input = { studentId, contractId: contractId!, lessonId: id, at: startsAt };
  try {
    await contracts.consumeCredit(teacherId, input, tx);
    return true;
  } catch (error) {
    if (!(error instanceof ProblemException) || error.code !== 'NO_CREDITS') throw error;
    return false;
  }
}

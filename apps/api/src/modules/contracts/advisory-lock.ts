import type { EntityManager } from 'typeorm';

/**
 * Serializes check-then-write sequences until the transaction ends: two requests cannot both see
 * a free slot, or both take the last credit.
 */
export async function lockForTransaction(manager: EntityManager, key: string): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
}

export const scheduleLockKey = (teacherId: string) => `contracts:schedule:${teacherId}`;

export const creditLockKey = (studentId: string) => `contracts:credits:${studentId}`;

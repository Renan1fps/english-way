import type { DataSource, EntityManager } from 'typeorm';

/**
 * Commits when `work` resolves and rolls back when it rejects. Every write inside must go through
 * the given manager, or it runs outside the transaction.
 */
export function runInTransaction<T>(
  dataSource: DataSource,
  work: (manager: EntityManager) => Promise<T>,
): Promise<T> {
  return dataSource.transaction(work);
}

import type { Db } from 'pg-boss';
import type { EntityManager } from 'typeorm';

/** Makes pg-boss run its SQL on the connection of the given transaction. */
export function transactionDb(manager: EntityManager): Db {
  const { queryRunner } = manager;
  // Any other manager would store the job even if the domain write rolled back.
  if (!queryRunner?.isTransactionActive) {
    throw new Error('enqueue: tx must be the manager of an open transaction');
  }
  return {
    async executeSql(text, values) {
      // The plain result of an UPDATE is [rows, count]; the structured one always has the rows.
      const result = await queryRunner.query(text, values, true);
      return { rows: result.records ?? [] };
    },
  };
}

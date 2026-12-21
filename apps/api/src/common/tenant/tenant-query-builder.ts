import { Brackets, ObjectLiteral, SelectQueryBuilder } from 'typeorm';

// Each of these would drop or bypass the tenant condition.
const UNSAFE_METHODS = [
  'where',
  'orWhere',
  'insert',
  'update',
  'delete',
  'softDelete',
  'restore',
] as const;

/**
 * Keeps the tenant condition in force: later conditions are parenthesized, so an OR inside them
 * cannot escape it, and the methods that would replace it throw.
 */
export function lockTenantCondition<T extends ObjectLiteral>(
  builder: SelectQueryBuilder<T>,
): SelectQueryBuilder<T> {
  const andWhere = builder.andWhere.bind(builder);
  const clone = builder.clone.bind(builder);
  const reject = (method: string) => () => {
    throw new Error(`Tenant query builder does not allow ${method}(); narrow it with andWhere()`);
  };
  return Object.assign(builder, {
    ...Object.fromEntries(UNSAFE_METHODS.map((method) => [method, reject(method)])),
    andWhere: (condition: Parameters<typeof andWhere>[0], parameters?: ObjectLiteral) =>
      andWhere(
        new Brackets((group) => (group as SelectQueryBuilder<T>).where(condition, parameters)),
      ),
    clone: () => lockTenantCondition(clone()),
  });
}

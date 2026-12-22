import { HttpStatus } from '@nestjs/common';
import type {
  DeepPartial,
  FindManyOptions,
  FindOptionsWhere,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { ProblemException } from '../errors';
import { lockTenantCondition } from './tenant-query-builder';

export type TenantOwned = { id: string; teacherId: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function notFound(): ProblemException {
  return new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
}

// TypeORM silently ignores an undefined condition, which would return every tenant's rows.
function assertTeacherId(teacherId: string): void {
  if (!teacherId) throw new Error('TenantRepository requires a teacherId');
}

/**
 * Access to teacher-owned rows. Another teacher's row behaves exactly like a missing one (404).
 * Inside a transaction, wrap the transaction manager's repository in a new instance.
 */
export class TenantRepository<T extends TenantOwned> {
  constructor(private readonly repository: Repository<T>) {}

  async find(teacherId: string, options: FindManyOptions<T> = {}): Promise<T[]> {
    assertTeacherId(teacherId);
    return this.repository.find({ ...options, where: this.scope(teacherId, options.where) });
  }

  async count(teacherId: string, options: FindManyOptions<T> = {}): Promise<number> {
    assertTeacherId(teacherId);
    return this.repository.count({ ...options, where: this.scope(teacherId, options.where) });
  }

  async findOneOrFail(teacherId: string, id: string): Promise<T> {
    assertTeacherId(teacherId);
    this.assertId(id);
    const entity = await this.repository.findOne({
      where: { id, teacherId } as FindOptionsWhere<T>,
    });
    if (!entity) throw notFound();
    return entity;
  }

  async save(teacherId: string, entity: DeepPartial<T>): Promise<T> {
    assertTeacherId(teacherId);
    const owned = entity as DeepPartial<T> & Partial<TenantOwned>;
    if (owned.teacherId && owned.teacherId !== teacherId) throw notFound();
    if (owned.id !== undefined) await this.assertNotOwnedByOthers(teacherId, owned.id);
    return this.repository.save(Object.assign(owned, { teacherId }));
  }

  /** Inserts, or overwrites the teacher's row that has the same `uniqueBy` values. */
  async upsert(
    teacherId: string,
    entity: QueryDeepPartialEntity<T>,
    uniqueBy: (keyof T & string)[],
  ): Promise<void> {
    assertTeacherId(teacherId);
    // The teacher is always in the conflict target, so another teacher's row never matches.
    await this.repository.upsert({ ...entity, teacherId }, ['teacherId', ...uniqueBy]);
  }

  async delete(teacherId: string, id: string): Promise<void> {
    assertTeacherId(teacherId);
    this.assertId(id);
    const result = await this.repository.delete({ id, teacherId } as FindOptionsWhere<T>);
    if (!result.affected) throw notFound();
  }

  /** A query on the teacher's rows. Add conditions with `andWhere`. */
  qb(teacherId: string, alias: string): SelectQueryBuilder<T> {
    assertTeacherId(teacherId);
    const builder = this.repository
      .createQueryBuilder(alias)
      .where(`${alias}.teacherId = :tenantTeacherId`, { tenantTeacherId: teacherId });
    return lockTenantCondition(builder);
  }

  private scope(teacherId: string, where: FindManyOptions<T>['where'] = {}) {
    const branches = [where].flat();
    const scoped = branches.length > 0 ? branches : [{}];
    return scoped.map((branch) => Object.assign({}, branch, { teacherId }) as FindOptionsWhere<T>);
  }

  private assertId(id: string): void {
    if (!UUID_PATTERN.test(id)) throw notFound();
  }

  // save() updates by primary key alone, so a known id would move another teacher's row.
  private async assertNotOwnedByOthers(teacherId: string, id: string): Promise<void> {
    this.assertId(id);
    const existing = await this.repository.findOne({
      where: { id } as FindOptionsWhere<T>,
      withDeleted: true,
    });
    if (existing && existing.teacherId !== teacherId) throw notFound();
  }
}

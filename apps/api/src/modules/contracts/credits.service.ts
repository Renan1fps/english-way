import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { creditLockKey } from './advisory-lock';
import { contractErrors } from './contract.errors';
import { toCreditEntryDto } from './contract.mapper';
import {
  computeBalance,
  expiredRemainders,
  nextExpiry,
  pickCreditToConsume,
} from './domain/credits';
import { packExpiresAt } from './domain/dates';
import type { CreditEntryDto, CreditsDto } from './dto/credits.dto';
import { Contract } from './entities/contract.entity';
import { CreditEntry } from './entities/credit-entry.entity';
import { PackCreditPolicy } from './pack-credit-policy';

export type ConsumeCreditInput = {
  studentId: string;
  contractId: string;
  lessonId: string;
  /** When the credit is used, normally the lesson start: it must not have expired by then. */
  at: Date;
};

export type PackPurchaseInput = { contractId: string; purchasedOn: string };

export type CreditBalance = { balance: number; nextExpiry: Date | null };

type Holder = { teacherId: string; studentId: string };

// Across all teachers: the job that writes credits off runs for the whole system.
const STUDENTS_WITH_EXPIRED_CREDITS = `
  SELECT DISTINCT p.teacher_id AS "teacherId", p.student_id AS "studentId"
  FROM credit_entries p
  WHERE p.reason = 'purchase' AND p.expires_at <= $1
    AND ($2::uuid IS NULL OR p.teacher_id = $2)
    AND NOT EXISTS (
      SELECT 1 FROM credit_entries e WHERE e.source_entry_id = p.id AND e.reason = 'expired')
    AND p.delta + COALESCE(
      (SELECT SUM(m.delta) FROM credit_entries m WHERE m.source_entry_id = p.id), 0) > 0
`;

/** The pack credit ledger. Entries are only ever inserted. */
@Injectable()
export class CreditsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly students: StudentsService,
    private readonly teachers: TeachersService,
    private readonly policy: PackCreditPolicy,
    private readonly clock: Clock,
  ) {}

  recordPackPurchase(
    teacherId: string,
    { contractId, purchasedOn }: PackPurchaseInput,
    tx?: EntityManager,
  ): Promise<CreditEntryDto> {
    return this.within(tx, async (manager) => {
      const contracts = new TenantRepository(manager.getRepository(Contract));
      const contract = await contracts.findOneOrFail(teacherId, contractId);
      if (contract.type !== 'pack') throw contractErrors.notPack();
      if (contract.status !== 'active') throw contractErrors.notActive();
      const { studentId } = contract;
      const expiresAt = packExpiresAt({
        purchasedOn,
        expiryDays: await this.policy.getExpiryDays({ teacherId, studentId }, manager),
        timezone: await this.teachers.getTimezone(teacherId, manager),
      });
      const entry = { studentId, contractId, delta: contract.lessonsPerPack!, expiresAt };
      return toCreditEntryDto(
        await this.ledger(manager).save(teacherId, { ...entry, reason: 'purchase' }),
      );
    });
  }

  /** Idempotent by lesson: a second call returns the first entry, even if it was refunded. */
  consume(
    teacherId: string,
    { studentId, contractId, lessonId, at }: ConsumeCreditInput,
    tx?: EntityManager,
  ): Promise<CreditEntryDto> {
    return this.within(tx, async (manager) => {
      await this.students.getForTeacher(teacherId, studentId, manager);
      await lockForTransaction(manager, creditLockKey(studentId));
      const ledger = this.ledger(manager);
      const [existing] = await ledger.find(teacherId, {
        where: { lessonId, reason: 'consumed' },
      });
      if (existing) return toCreditEntryDto(existing);
      const entries = await this.entriesOf(manager, { teacherId, studentId });
      const sourceEntryId = pickCreditToConsume(
        entries.filter((entry) => entry.contractId === contractId),
        at,
      );
      if (!sourceEntryId) throw contractErrors.noCredits();
      const entry = { studentId, contractId, lessonId, sourceEntryId, delta: -1 };
      return toCreditEntryDto(await ledger.save(teacherId, { ...entry, reason: 'consumed' }));
    });
  }

  /** Idempotent, and a no-op for a lesson that consumed no credit. */
  refund(teacherId: string, lessonId: string, tx?: EntityManager): Promise<void> {
    return this.within(tx, async (manager) => {
      const ledger = this.ledger(manager);
      const [consumed] = await ledger.find(teacherId, {
        where: { lessonId, reason: 'consumed' },
      });
      if (!consumed) return;
      const { studentId, contractId, sourceEntryId } = consumed;
      await lockForTransaction(manager, creditLockKey(studentId));
      const refunds = await ledger.find(teacherId, { where: { lessonId, reason: 'refunded' } });
      if (refunds.length > 0) return;
      const entry = { studentId, contractId, lessonId, sourceEntryId, delta: 1 };
      await ledger.save(teacherId, { ...entry, reason: 'refunded' });
    });
  }

  async getBalance(teacherId: string, studentId: string): Promise<CreditBalance> {
    await this.students.getForTeacher(teacherId, studentId);
    const entries = await this.entriesOf(this.dataSource.manager, { teacherId, studentId });
    const now = this.clock.now();
    return { balance: computeBalance(entries, now), nextExpiry: nextExpiry(entries, now) };
  }

  async getStatement(teacherId: string, studentId: string): Promise<CreditsDto> {
    await this.students.getForTeacher(teacherId, studentId);
    const entries = await this.entriesOf(this.dataSource.manager, { teacherId, studentId });
    return {
      balance: computeBalance(entries, this.clock.now()),
      entries: entries.map(toCreditEntryDto).reverse(),
    };
  }

  /** Returns how many purchases were written off. Safe to repeat. */
  async expire(teacherId: string | undefined, now: Date): Promise<number> {
    const holders: Holder[] = await this.dataSource.query(STUDENTS_WITH_EXPIRED_CREDITS, [
      now,
      teacherId ?? null,
    ]);
    let written = 0;
    for (const holder of holders) written += await this.expireFor(holder, now);
    return written;
  }

  private expireFor(holder: Holder, now: Date): Promise<number> {
    return runInTransaction(this.dataSource, async (manager) => {
      const { teacherId, studentId } = holder;
      await lockForTransaction(manager, creditLockKey(studentId));
      const entries = await this.entriesOf(manager, holder);
      const lots = expiredRemainders(entries, now);
      for (const { purchaseId, remaining } of lots) {
        const { contractId } = entries.find((entry) => entry.id === purchaseId)!;
        const entry = { studentId, contractId, sourceEntryId: purchaseId, delta: -remaining };
        await this.ledger(manager).save(teacherId, { ...entry, reason: 'expired' });
      }
      return lots.length;
    });
  }

  /** Oldest first. */
  private entriesOf(manager: EntityManager, { teacherId, studentId }: Holder) {
    return this.ledger(manager).find(teacherId, {
      where: { studentId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  private ledger(manager: EntityManager): TenantRepository<CreditEntry> {
    return new TenantRepository(manager.getRepository(CreditEntry));
  }

  private within<T>(
    tx: EntityManager | undefined,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return tx ? work(tx) : runInTransaction(this.dataSource, work);
  }
}

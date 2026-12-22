import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { runInTransaction } from '../../common/db';
import { ContractsService, localDateOf } from '../contracts';
import type { ContractSummary } from '../contracts';
import { LessonsService } from '../scheduling';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { ChargeIssuer } from './charge-issuer';
import type { NewCharge } from './charge-issuer';
import { billablePeriods, monthInstants, previousMonth } from './domain/billing-periods';
import { draftMonthlyCharge, draftPerLessonCharge } from './domain/charge-calculator';
import type { ChargeDraft } from './domain/charge-calculator';

type Billing = { contract: ContractSummary; timezone: string; today: string; studentName: string };

/** Creates the charges that contracts call for. Safe to repeat: a period is charged once. */
@Injectable()
export class ChargeGenerationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly contracts: ContractsService,
    private readonly lessons: LessonsService,
    private readonly students: StudentsService,
    private readonly teachers: TeachersService,
    private readonly issuer: ChargeIssuer,
  ) {}

  /** Returns how many charges were created for the contract as of the instant. */
  async generate(contract: ContractSummary, at: Date): Promise<number> {
    const { teacherId, studentId, type } = contract;
    if (contract.priceCents === 0) return 0;
    if (!(await this.teachers.hasFeature(teacherId, 'charges'))) return 0;
    const timezone = await this.teachers.getTimezone(teacherId);
    const { name: studentName } = await this.students.getForTeacher(teacherId, studentId);
    const billing = { contract, timezone, today: localDateOf(at, timezone), studentName };
    const drafts = type === 'monthly' ? await this.monthly(billing) : await this.perLesson(billing);
    let created = 0;
    for (const draft of drafts) {
      if (await this.issue(contract, draft)) created += 1;
    }
    return created;
  }

  private async monthly({ contract, timezone, today, studentName }: Billing) {
    const { id, teacherId, priceCents, billingDay, startsOn, endsOn, createdAt } = contract;
    const terms = { id, priceCents, billingDay: billingDay!, startsOn, endsOn, studentName };
    const registeredOn = localDateOf(createdAt, timezone);
    const pauses = (await this.contracts.getPauses(teacherId, id)).map(
      ({ fromDate, untilDate }) => ({ from: fromDate, until: untilDate }),
    );
    return billablePeriods(terms, { today, registeredOn })
      .map((period) => draftMonthlyCharge(terms, period, pauses))
      .filter((draft): draft is ChargeDraft => draft !== null);
  }

  /** In arrears: on the 1st, for the lessons of the month before. */
  private async perLesson({ contract, timezone, today, studentName }: Billing) {
    if (!today.endsWith('-01')) return [];
    const { id, teacherId, priceCents } = contract;
    const period = previousMonth(today);
    const range = { contractId: id, ...monthInstants(period, timezone) };
    const lessons = (await this.lessons.listCountedAsGiven(teacherId, range)).map((lesson) => ({
      id: lesson.id,
      localDate: localDateOf(lesson.startsAt, timezone),
    }));
    const draft = draftPerLessonCharge({ id, priceCents, studentName }, lessons, period);
    return draft ? [draft] : [];
  }

  private issue(contract: ContractSummary, draft: ChargeDraft) {
    const { teacherId, studentId, collectionMode, type } = contract;
    const kind: NewCharge['kind'] = type;
    const charge = { ...draft, teacherId, studentId, collectionMode, kind };
    return runInTransaction(this.dataSource, (tx) => this.issuer.issue(tx, charge));
  }
}

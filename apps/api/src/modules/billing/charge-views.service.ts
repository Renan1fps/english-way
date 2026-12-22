import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { TenantRepository } from '../../common/tenant';
import { localDateOf } from '../contracts';
import { StudentsService } from '../students';
import type { EnrollmentContext } from '../students';
import type { TeacherContext } from '../teachers';
import { toChargeDto, toStudentChargeDto } from './charge.mapper';
import { monthInstants, monthOf } from './domain/billing-periods';
import { billingStanding } from './domain/charge-status';
import type {
  ChargeDto,
  ChargeListDto,
  ChargeTotalsDto,
  ListChargesDto,
  StudentBillingDto,
  StudentChargeDto,
} from './dto/charge.dto';
import { Charge } from './entities/charge.entity';

const PROFILE_CHARGES = 6;
const LATEST_FIRST = { dueOn: 'DESC', createdAt: 'DESC' } as const;

function sumOf(charges: Charge[]): number {
  return charges.reduce((total, charge) => total + charge.amountCents, 0);
}

/** Charges as the screens show them. */
@Injectable()
export class ChargeViewsService {
  private readonly charges: TenantRepository<Charge>;

  constructor(
    @InjectRepository(Charge) repository: Repository<Charge>,
    private readonly students: StudentsService,
    private readonly clock: Clock,
  ) {
    this.charges = new TenantRepository(repository);
  }

  async one(teacherId: string, charge: Charge): Promise<ChargeDto> {
    const [view] = await this.named(teacherId, [charge]);
    return view!;
  }

  async list(teacher: TeacherContext, filter: ListChargesDto): Promise<ChargeListDto> {
    const { teacherId } = teacher;
    const { studentId } = filter;
    if (studentId) await this.students.getForTeacher(teacherId, studentId);
    const charges = await this.filtered(teacherId, filter);
    return {
      charges: await this.named(teacherId, charges),
      totals: await this.totals(teacher, studentId),
    };
  }

  async forProfile(teacherId: string, studentId: string): Promise<StudentBillingDto> {
    await this.students.getForTeacher(teacherId, studentId);
    const charges = await this.charges.find(teacherId, {
      where: { studentId },
      order: LATEST_FIRST,
    });
    const open = charges.filter(({ status }) => status === 'pending' || status === 'overdue');
    const paidTimes = charges.flatMap(({ paidAt }) => (paidAt ? [paidAt.getTime()] : []));
    return {
      status: billingStanding(charges.map((charge) => charge.status)),
      openCents: sumOf(open),
      lastPaidAt: paidTimes.length > 0 ? new Date(Math.max(...paidTimes)) : null,
      charges: await this.named(teacherId, charges.slice(0, PROFILE_CHARGES)),
    };
  }

  async forEnrollment({ teacherId, studentId }: EnrollmentContext): Promise<StudentChargeDto[]> {
    const charges = await this.charges.find(teacherId, {
      where: { studentId },
      order: LATEST_FIRST,
    });
    return charges.map(toStudentChargeDto);
  }

  private filtered(teacherId: string, { status, studentId, from, to }: ListChargesDto) {
    const query = this.charges
      .qb(teacherId, 'charge')
      .orderBy('charge.dueOn', 'DESC')
      .addOrderBy('charge.createdAt', 'DESC');
    if (status) query.andWhere('charge.status = :status', { status });
    if (studentId) query.andWhere('charge.studentId = :studentId', { studentId });
    if (from) query.andWhere('charge.dueOn >= :from', { from });
    if (to) query.andWhere('charge.dueOn <= :to', { to });
    return query.getMany();
  }

  private async totals(
    { teacherId, timezone }: TeacherContext,
    studentId: string | undefined,
  ): Promise<ChargeTotalsDto> {
    const month = monthInstants(monthOf(localDateOf(this.clock.now(), timezone)), timezone);
    const query = this.charges.qb(teacherId, 'charge').andWhere(
      `charge.status IN ('pending', 'overdue')
         OR (charge.status = 'paid' AND charge.paidAt >= :from AND charge.paidAt < :to)`,
      month,
    );
    if (studentId) query.andWhere('charge.studentId = :studentId', { studentId });
    const charges = await query.getMany();
    const inStatus = (status: Charge['status']) =>
      sumOf(charges.filter((charge) => charge.status === status));
    return {
      pendingCents: inStatus('pending'),
      overdueCents: inStatus('overdue'),
      paidThisMonthCents: inStatus('paid'),
    };
  }

  private async named(teacherId: string, charges: Charge[]): Promise<ChargeDto[]> {
    const ids = [...new Set(charges.map((charge) => charge.studentId))];
    const names = await this.students.getNames(teacherId, ids);
    return charges.map((charge) => toChargeDto(charge, names.get(charge.studentId) ?? ''));
  }
}

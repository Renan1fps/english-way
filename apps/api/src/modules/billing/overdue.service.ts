import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThanOrEqual, Repository } from 'typeorm';
import { AppConfig } from '../../common/config';
import { TenantRepository } from '../../common/tenant';
import { localDateOf } from '../contracts';
import { TeachersService } from '../teachers';
import { isOverdue } from './domain/charge-calculator';
import { Charge } from './entities/charge.entity';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class OverdueService {
  private readonly charges: TenantRepository<Charge>;

  constructor(
    @InjectRepository(Charge) private readonly repository: Repository<Charge>,
    private readonly teachers: TeachersService,
    private readonly config: AppConfig,
  ) {
    this.charges = new TenantRepository(repository);
  }

  /** Across all teachers, each in their own timezone. Returns how many became overdue. */
  async markOverdue(at: Date): Promise<number> {
    // A day ahead of UTC covers the timezones where it is already tomorrow.
    const latest = new Date(at.getTime() + DAY_MS).toISOString().slice(0, 'YYYY-MM-DD'.length);
    const due = await this.repository.find({
      select: { teacherId: true },
      where: { status: 'pending', dueOn: LessThanOrEqual(latest) },
    });
    let marked = 0;
    for (const teacherId of new Set(due.map((charge) => charge.teacherId))) {
      marked += await this.markForTeacher(teacherId, at);
    }
    return marked;
  }

  private async markForTeacher(teacherId: string, at: Date): Promise<number> {
    const today = localDateOf(at, await this.teachers.getTimezone(teacherId));
    const pending = await this.charges.find(teacherId, { where: { status: 'pending' } });
    const ids = pending
      .filter((charge) => isOverdue(charge, today, this.config.chargeGraceDays))
      .map((charge) => charge.id);
    if (ids.length === 0) return 0;
    // The status condition keeps a charge settled meanwhile as it is.
    const { affected } = await this.repository.update(
      { id: In(ids), teacherId, status: 'pending' },
      { status: 'overdue' },
    );
    return affected ?? 0;
  }
}

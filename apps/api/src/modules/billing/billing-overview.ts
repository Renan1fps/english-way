import { Injectable, OnModuleInit } from '@nestjs/common';
import { OverviewContributors } from '../lesson-logs';
import type { OverviewContributor, StudentRef } from '../lesson-logs';
import { ChargesService } from './charges.service';

/** What billing adds to the student's overview. */
@Injectable()
export class BillingOverview implements OverviewContributor, OnModuleInit {
  constructor(
    private readonly contributors: OverviewContributors,
    private readonly charges: ChargesService,
  ) {}

  onModuleInit(): void {
    this.contributors.register(this);
  }

  amountDueCents({ teacherId, studentId }: StudentRef): Promise<number> {
    return this.charges.amountDueCents(teacherId, studentId);
  }
}

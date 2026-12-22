import { Injectable } from '@nestjs/common';
import type { StudentRef } from './student-record.service';

/**
 * What modules built on top of this one add to the student's overview, without being imported
 * here: billing knows the amount due, and make-up credits belong to cancellations.
 */
export interface OverviewContributor {
  amountDueCents?(student: StudentRef): Promise<number>;
  openMakeups?(student: StudentRef): Promise<number>;
}

/** Register contributors from `onModuleInit`. With none, every figure is 0. */
@Injectable()
export class OverviewContributors {
  private readonly contributors: OverviewContributor[] = [];

  register(contributor: OverviewContributor): void {
    this.contributors.push(contributor);
  }

  async total(figure: keyof OverviewContributor, student: StudentRef): Promise<number> {
    let total = 0;
    for (const contributor of this.contributors) {
      total += (await contributor[figure]?.(student)) ?? 0;
    }
    return total;
  }
}

import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { PoliciesService } from '../policies';

export type PolicyHolder = { teacherId: string; studentId: string };

/** How long pack credits last for a student. */
export abstract class PackCreditPolicy {
  abstract getExpiryDays(holder: PolicyHolder, tx: EntityManager): Promise<number | null>;
}

/** The student's effective policy at the moment of the purchase; null means no expiry. */
@Injectable()
export class EffectivePackCreditPolicy extends PackCreditPolicy {
  constructor(private readonly policies: PoliciesService) {
    super();
  }

  async getExpiryDays(
    { teacherId, studentId }: PolicyHolder,
    tx: EntityManager,
  ): Promise<number | null> {
    const { packCreditExpiryDays } = await this.policies.getEffective(teacherId, studentId, tx);
    return packCreditExpiryDays;
  }
}

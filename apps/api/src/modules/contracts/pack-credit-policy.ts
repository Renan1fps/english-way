import { Injectable } from '@nestjs/common';
import { PoliciesService } from '../policies';

export type PolicyHolder = { teacherId: string; studentId: string };

/** How long pack credits last for a student. */
export abstract class PackCreditPolicy {
  abstract getExpiryDays(holder: PolicyHolder): Promise<number | null>;
}

/** The student's effective policy at the moment of the purchase; null means no expiry. */
@Injectable()
export class EffectivePackCreditPolicy extends PackCreditPolicy {
  constructor(private readonly policies: PoliciesService) {
    super();
  }

  async getExpiryDays({ teacherId, studentId }: PolicyHolder): Promise<number | null> {
    const { packCreditExpiryDays } = await this.policies.getEffective(teacherId, studentId);
    return packCreditExpiryDays;
  }
}

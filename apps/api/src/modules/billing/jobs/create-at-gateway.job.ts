import { Injectable } from '@nestjs/common';
import { JobHandler } from '../../../common/jobs';
import { GatewayCollection } from '../gateway-collection';

export const CREATE_AT_GATEWAY_JOB = 'charges.create-at-gateway';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'charges.create-at-gateway': { chargeId: string };
  }
}

@Injectable()
export class CreateAtGatewayJob {
  constructor(private readonly gateway: GatewayCollection) {}

  @JobHandler(CREATE_AT_GATEWAY_JOB)
  create({ chargeId }: { chargeId: string }): Promise<void> {
    return this.gateway.createCharge(chargeId);
  }
}

import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../common/config';
import type { PaymentGateway } from '../payment-gateway.port';
import { FakePaymentGateway } from './fake.gateway';

/** Adapters by name. `PAYMENT_GATEWAY` picks the one for new accounts and charges. */
@Injectable()
export class PaymentGatewayRegistry {
  private readonly gateways: Map<string, PaymentGateway>;
  private readonly currentName: string;

  constructor(fake: FakePaymentGateway, config: AppConfig) {
    this.gateways = new Map<string, PaymentGateway>([[fake.name, fake]]);
    this.currentName = config.paymentGateway;
    if (!this.gateways.has(this.currentName)) {
      throw new Error(`Unknown PAYMENT_GATEWAY "${this.currentName}"`);
    }
  }

  get current(): PaymentGateway {
    return this.gateways.get(this.currentName)!;
  }

  /** Undefined for a name no adapter has. */
  find(name: string): PaymentGateway | undefined {
    return this.gateways.get(name);
  }

  get(name: string): PaymentGateway {
    const gateway = this.find(name);
    if (!gateway) throw new Error(`No payment gateway named "${name}"`);
    return gateway;
  }
}

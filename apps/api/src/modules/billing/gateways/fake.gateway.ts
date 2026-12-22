import { Injectable } from '@nestjs/common';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { AppConfig } from '../../../common/config';
import type {
  GatewayCharge,
  GatewayChargeInput,
  GatewayEvent,
  PaymentGateway,
  TeacherAccount,
  TeacherAccountInput,
} from '../payment-gateway.port';
import { FAKE_PROVIDER } from '../payment-gateway.port';

export const FAKE_SIGNATURE_HEADER = 'x-fake-signature';

const EVENT_TYPES: GatewayEvent['type'][] = ['paid', 'refunded', 'canceled'];
const ACCOUNT_ID_LENGTH = 24;
const RANDOM_SECRET_BYTES = 32;

export type SignedWebhook = { headers: Record<string, string>; rawBody: Buffer };

/** Stands in for a provider in development and tests. Moves no money. */
@Injectable()
export class FakePaymentGateway implements PaymentGateway {
  readonly name = FAKE_PROVIDER;
  private readonly secret: string;

  constructor(private readonly config: AppConfig) {
    // Without a configured secret nothing outside this process can forge a webhook.
    this.secret = config.fakeGatewaySecret ?? randomBytes(RANDOM_SECRET_BYTES).toString('hex');
  }

  async createTeacherAccount({ teacherId }: TeacherAccountInput): Promise<TeacherAccount> {
    const digest = createHash('sha256').update(teacherId).digest('hex');
    return { externalAccountId: `fake_acc_${digest.slice(0, ACCOUNT_ID_LENGTH)}` };
  }

  async createCharge({ chargeId }: GatewayChargeInput): Promise<GatewayCharge> {
    const externalChargeId = `fake_ch_${chargeId}`;
    return {
      externalChargeId,
      paymentUrl: `${this.config.appUrl}/dev/fake-pay/${externalChargeId}`,
      pixCopyPaste: `fake-pix-${externalChargeId}`,
    };
  }

  async cancelCharge(): Promise<void> {}

  signWebhook(event: GatewayEvent): SignedWebhook {
    const rawBody = Buffer.from(JSON.stringify(event));
    const headers = {
      'content-type': 'application/json',
      [FAKE_SIGNATURE_HEADER]: this.sign(rawBody).toString('hex'),
    };
    return { headers, rawBody };
  }

  parseWebhook(headers: Record<string, string>, rawBody: Buffer): GatewayEvent {
    const received = Buffer.from(headers[FAKE_SIGNATURE_HEADER] ?? '', 'hex');
    const expected = this.sign(rawBody);
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      throw new Error('Invalid webhook signature');
    }
    return toEvent(JSON.parse(rawBody.toString('utf8')));
  }

  private sign(rawBody: Buffer): Buffer {
    return createHmac('sha256', this.secret).update(rawBody).digest();
  }
}

function toEvent(body: Record<string, unknown>): GatewayEvent {
  const { externalEventId, externalChargeId, type } = body;
  const occurredAt = new Date(String(body.occurredAt));
  const hasIds = typeof externalEventId === 'string' && typeof externalChargeId === 'string';
  const isKnownType = EVENT_TYPES.includes(type as GatewayEvent['type']);
  if (!hasIds || !isKnownType || Number.isNaN(occurredAt.getTime())) {
    throw new Error('Invalid webhook body');
  }
  return { externalEventId, externalChargeId, type: type as GatewayEvent['type'], occurredAt };
}

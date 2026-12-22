/** The stand-in until a real provider is chosen (ADR-006): it takes no money and has no pages. */
export const FAKE_PROVIDER = 'fake';

export type PaymentMethod = 'pix' | 'card';

export type TeacherAccountInput = {
  /** Our id, sent as external reference. */
  teacherId: string;
  name: string;
  email: string;
  taxId: string;
};

export type TeacherAccount = { externalAccountId: string; onboardingUrl?: string };

export type GatewayChargeInput = {
  externalAccountId: string;
  /** Our id, sent as external reference: asking twice must not create two charges. */
  chargeId: string;
  amountCents: number;
  dueOn: string;
  methods: PaymentMethod[];
  payer: { name: string; email: string; taxId: string };
  /** 0 in the MVP; showcase commission in Phase 2. */
  platformFeeCents: number;
};

export type GatewayCharge = {
  externalChargeId: string;
  paymentUrl: string;
  pixCopyPaste?: string;
};

export type GatewayEvent = {
  externalEventId: string;
  externalChargeId: string;
  type: 'paid' | 'refunded' | 'canceled';
  occurredAt: Date;
};

/** A payment provider (ADR-006). Adapters live in `gateways/<provider>.gateway.ts`. */
export interface PaymentGateway {
  readonly name: 'fake' | string;
  createTeacherAccount(input: TeacherAccountInput): Promise<TeacherAccount>;
  createCharge(input: GatewayChargeInput): Promise<GatewayCharge>;
  cancelCharge(externalChargeId: string): Promise<void>;
  /** Throws on a bad signature. Header names are lower case. */
  parseWebhook(headers: Record<string, string>, rawBody: Buffer): GatewayEvent;
}

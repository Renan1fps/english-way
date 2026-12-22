import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.schema';

export type AbacatePaySettings = {
  apiKey: string;
  webhookSecret: string;
  methods: Env['ABACATEPAY_METHODS'];
  productIds: Record<'inicio' | 'profissional' | 'sem_limite', string>;
};

export type GoogleCredentials = { clientId: string; clientSecret: string; redirectUri: string };

export type StorageSettings = {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
};

@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get isProduction(): boolean {
    return this.get('NODE_ENV') === 'production';
  }

  get isDevelopment(): boolean {
    return this.get('NODE_ENV') === 'development';
  }

  get mailDriver(): Env['MAIL_DRIVER'] {
    return this.get('MAIL_DRIVER');
  }

  get mailpitUrl(): string {
    return this.get('MAILPIT_URL') ?? 'http://localhost:8025';
  }

  get e2eTestEndpoints(): boolean {
    return !this.isProduction && this.get('E2E_TEST_ENDPOINTS') === 'true';
  }

  /** Null until the API key and the sender are set. */
  get resend(): { apiKey: string; from: string } | null {
    const apiKey = this.get('RESEND_API_KEY');
    const from = this.get('MAIL_FROM');
    return apiKey && from ? { apiKey, from } : null;
  }

  get port(): number {
    return this.get('PORT');
  }

  get databaseUrl(): string {
    return this.get('DATABASE_URL');
  }

  get databaseDirectUrl(): string {
    return this.get('DATABASE_DIRECT_URL');
  }

  get appUrl(): string {
    return this.get('APP_URL');
  }

  get apiUrl(): string {
    return this.get('API_URL');
  }

  get sessionSecret(): string {
    return this.get('SESSION_SECRET');
  }

  /** Null until the three Google variables are set. */
  get google(): GoogleCredentials | null {
    const clientId = this.get('GOOGLE_CLIENT_ID');
    const clientSecret = this.get('GOOGLE_CLIENT_SECRET');
    const redirectUri = this.get('GOOGLE_REDIRECT_URI');
    if (!clientId || !clientSecret || !redirectUri) return null;
    return { clientId, clientSecret, redirectUri };
  }

  /** Null until the region, the bucket and both keys are set. */
  get storage(): StorageSettings | null {
    const region = this.get('S3_REGION');
    const bucket = this.get('S3_BUCKET');
    const accessKeyId = this.get('S3_ACCESS_KEY_ID');
    const secretAccessKey = this.get('S3_SECRET_ACCESS_KEY');
    if (!region || !bucket || !accessKeyId || !secretAccessKey) return null;
    const endpoint = this.get('S3_ENDPOINT');
    const forcePathStyle = this.get('S3_FORCE_PATH_STYLE') === 'true';
    return { endpoint, region, bucket, accessKeyId, secretAccessKey, forcePathStyle };
  }

  get encryptionKey(): Buffer {
    return Buffer.from(this.get('ENCRYPTION_KEY'), 'base64');
  }

  get trialDays(): number {
    return this.get('TRIAL_DAYS');
  }

  /** Null while the subscriptions are billed by the fake provider. */
  get abacatepay(): AbacatePaySettings | null {
    if (this.get('SUBSCRIPTION_BILLING_PROVIDER') !== 'abacatepay') return null;
    // The environment schema refused to boot without them.
    return {
      apiKey: this.get('ABACATEPAY_API_KEY')!,
      webhookSecret: this.get('ABACATEPAY_WEBHOOK_SECRET')!,
      methods: this.get('ABACATEPAY_METHODS'),
      productIds: {
        inicio: this.get('ABACATEPAY_PRODUCT_INICIO')!,
        profissional: this.get('ABACATEPAY_PRODUCT_PROFISSIONAL')!,
        sem_limite: this.get('ABACATEPAY_PRODUCT_SEM_LIMITE')!,
      },
    };
  }

  get subscriptionGraceDays(): number {
    return this.get('SUBSCRIPTION_GRACE_DAYS');
  }

  get fakePlatformGatewaySecret(): string | undefined {
    return this.get('FAKE_PLATFORM_GATEWAY_SECRET');
  }

  get chargeGraceDays(): number {
    return this.get('CHARGE_GRACE_DAYS');
  }

  get platformPaymentsEnabled(): boolean {
    return this.get('PLATFORM_PAYMENTS_ENABLED') === 'true';
  }

  get paymentGateway(): string {
    return this.get('PAYMENT_GATEWAY') || 'fake';
  }

  get fakeGatewaySecret(): string | undefined {
    return this.get('FAKE_GATEWAY_SECRET');
  }

  get logLevel(): Env['LOG_LEVEL'] {
    return this.get('LOG_LEVEL');
  }

  private get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true }) as Env[K];
  }
}

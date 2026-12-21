import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.schema';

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

  get encryptionKey(): Buffer {
    return Buffer.from(this.get('ENCRYPTION_KEY'), 'base64');
  }

  get logLevel(): Env['LOG_LEVEL'] {
    return this.get('LOG_LEVEL');
  }

  private get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true }) as Env[K];
  }
}

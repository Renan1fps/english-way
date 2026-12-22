import { Injectable } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { PinoLogger } from 'nestjs-pino';

export type AlertName = 'charges-generate-missed' | 'webhook-failure-rate' | 'api-5xx-rate';

/**
 * One place to raise an operational alert: an error log line with an `alert` field, and a Sentry
 * message when Sentry is configured. docs/operations.md says which rules to create on them.
 */
@Injectable()
export class AlertsService {
  constructor(private readonly logger: PinoLogger) {}

  raise(alert: AlertName, details: Record<string, unknown>): void {
    this.logger.error({ alert, ...details }, 'Alert');
    Sentry.captureMessage(`Alert: ${alert}`, {
      level: 'error',
      tags: { alert },
      extra: details,
    });
  }
}

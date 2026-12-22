import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { Clock } from '../../common/clock';
import { AlertsService } from './alerts.service';
import { exceedsRate, SERVER_ERROR_RULE } from './domain/rates';
import type { Counts } from './domain/rates';

export const WINDOW_MINUTES = 10;
const MINUTE_MS = 60_000;
const SERVER_ERROR_STATUS = 500;

/** The share of 5xx answers of this API instance over a sliding window. */
@Injectable()
export class ServerErrorRate {
  private readonly buckets = new Map<number, Counts>();
  private silentUntil = 0;

  constructor(
    private readonly alerts: AlertsService,
    private readonly clock: Clock,
  ) {}

  record(status: number): void {
    const minute = Math.floor(this.clock.now().getTime() / MINUTE_MS);
    const bucket = this.buckets.get(minute) ?? { total: 0, failed: 0 };
    bucket.total += 1;
    if (status >= SERVER_ERROR_STATUS) bucket.failed += 1;
    this.buckets.set(minute, bucket);
    const window = this.windowEndingAt(minute);
    // One alert per window, however many requests keep failing.
    if (minute < this.silentUntil || !exceedsRate(window, SERVER_ERROR_RULE)) return;
    this.silentUntil = minute + WINDOW_MINUTES;
    this.alerts.raise('api-5xx-rate', { ...window, windowMinutes: WINDOW_MINUTES });
  }

  private windowEndingAt(minute: number): Counts {
    const window = { total: 0, failed: 0 };
    for (const [start, { total, failed }] of this.buckets) {
      if (start <= minute - WINDOW_MINUTES) this.buckets.delete(start);
      else {
        window.total += total;
        window.failed += failed;
      }
    }
    return window;
  }
}

@Injectable()
export class ServerErrorRateMiddleware implements NestMiddleware {
  constructor(private readonly rate: ServerErrorRate) {}

  use(_request: Request, response: Response, next: NextFunction): void {
    response.on('finish', () => this.rate.record(response.statusCode));
    next();
  }
}

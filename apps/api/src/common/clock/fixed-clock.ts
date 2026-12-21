import { Clock } from './clock';

export const FIXED_CLOCK_START = '2027-01-15T12:00:00.000Z';

/** A clock that only moves when a test tells it to. */
export class FixedClock extends Clock {
  private time: number;

  constructor(start: Date | string = FIXED_CLOCK_START) {
    super();
    this.time = new Date(start).getTime();
  }

  now(): Date {
    return new Date(this.time);
  }

  set(instant: Date | string): void {
    this.time = new Date(instant).getTime();
  }

  advance(milliseconds: number): void {
    this.time += milliseconds;
  }
}

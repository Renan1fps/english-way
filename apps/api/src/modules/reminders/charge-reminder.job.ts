import { Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler } from '../../common/jobs';
import type { CronPayload } from '../../common/jobs';
import { ChargesService } from '../billing';
import type { ReminderFilter } from '../billing';
import { ChargeEmails } from './charge-emails';
import type { ChargeNotice } from './charge-emails';

declare module '../../common/jobs' {
  interface JobPayloads {
    'notifications.charge-reminder': CronPayload;
  }
}

const TIMEZONE = 'America/Sao_Paulo';

type Rule = ChargeNotice & {
  /** The due date, in days from today. */
  dueInDays: number;
  statuses: ReminderFilter['status'][];
};

// A charge past its due date stays pending during the grace days, and is reminded all the same.
const OPEN: ReminderFilter['status'][] = ['pending', 'overdue'];

const RULES: Rule[] = [
  { kind: 'due_soon', template: 'charge-reminder', dueInDays: 3, statuses: ['pending'] },
  { kind: 'overdue_1', template: 'charge-overdue', dueInDays: -1, statuses: OPEN },
  { kind: 'overdue_7', template: 'charge-overdue', dueInDays: -7, statuses: OPEN },
];

@Injectable()
export class ChargeReminderJob {
  constructor(
    private readonly charges: ChargesService,
    private readonly chargeEmails: ChargeEmails,
    private readonly logger: PinoLogger,
  ) {}

  /** Daily at 09:00 in Brasília, after overdue charges were marked. */
  @JobHandler('notifications.charge-reminder', { cron: '0 9 * * *', tz: TIMEZONE })
  async remind({ scheduledFor }: CronPayload): Promise<void> {
    const today = DateTime.fromISO(scheduledFor, { zone: TIMEZONE });
    let reminded = 0;
    for (const rule of RULES) {
      reminded += await this.apply(rule, today.plus({ days: rule.dueInDays }).toISODate()!);
    }
    this.logger.info({ scheduledFor, reminded }, 'Queued charge reminders');
  }

  private async apply({ statuses, ...notice }: Rule, dueOn: string): Promise<number> {
    let found = 0;
    for (const status of statuses) {
      const charges = await this.charges.listForReminders({ status, dueOn });
      for (const charge of charges) await this.chargeEmails.send(charge, notice);
      found += charges.length;
    }
    return found;
  }
}

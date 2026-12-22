import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../common/config';
import type { ChargeSummary } from '../billing';
import { EmailQueue, formatBrl, formatDate } from '../notifications';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { paymentsPath } from './student-area';

export type ChargeNotice = {
  template: 'charge-created' | 'charge-reminder' | 'charge-overdue';
  /** Which of a charge's notices this is: each is sent once. */
  kind: 'created' | 'due_soon' | 'overdue_1' | 'overdue_7';
};

/** The emails about a charge, sent to the address the teacher has for the student. */
@Injectable()
export class ChargeEmails {
  constructor(
    private readonly students: StudentsService,
    private readonly teachers: TeachersService,
    private readonly emails: EmailQueue,
    private readonly config: AppConfig,
  ) {}

  async send(charge: ChargeSummary, { template, kind }: ChargeNotice): Promise<void> {
    const { id, teacherId, studentId, description, amountCents, dueOn } = charge;
    if (!(await this.teachers.hasFeature(teacherId, 'charges'))) return;
    const { name, email, userId } = await this.students.getContact(teacherId, studentId);
    if (!email) return;
    const { displayName } = await this.teachers.getById(teacherId);
    const data = {
      name,
      teacherName: displayName,
      description,
      amount: formatBrl(amountCents),
      dueOn: formatDate(dueOn),
      link: new URL(paymentsPath(studentId), this.config.appUrl).toString(),
      needsInvite: !userId,
    };
    await this.emails.enqueue(
      { to: email, template, data },
      { idempotencyKey: `charge-reminder:${id}:${kind}` },
    );
  }
}

import { HttpStatus, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { runInTransaction } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { AuthService } from '../auth';
import { ChargesService } from '../billing';
import { CalendarConnectionsService } from '../calendar';
import { MaterialsService } from '../materials';
import { EnrollmentsService } from '../students';
import { SubscriptionsService } from '../subscriptions';
import { TeachersService } from '../teachers';
import { retentionEndDate } from './domain/retention';
import { RetainedCharge } from './entities/retained-charge.entity';

export type TeacherDeletion = {
  teacherId: string;
  userId: string;
  password: string;
  response: Response;
};

export type StudentDeletion = { userId: string; password: string; response: Response };

/** LGPD erasure. External systems go first, so that a failure leaves the call to be repeated. */
@Injectable()
export class AccountDeletionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly auth: AuthService,
    private readonly teachers: TeachersService,
    private readonly enrollments: EnrollmentsService,
    private readonly subscriptions: SubscriptionsService,
    private readonly calendar: CalendarConnectionsService,
    private readonly materials: MaterialsService,
    private readonly charges: ChargesService,
    private readonly clock: Clock,
  ) {}

  /** The user is kept only when another teacher still has them as a student. */
  async deleteTeacher({ teacherId, userId, password, response }: TeacherDeletion): Promise<void> {
    await this.auth.confirmPassword(userId, password);
    await this.subscriptions.cancelForDeletion(teacherId);
    await this.calendar.disconnectIfConnected(teacherId);
    await this.materials.purgeTeacherFiles(teacherId);
    await runInTransaction(this.dataSource, async (tx) => {
      await this.retainPayments(teacherId, tx);
      await this.teachers.remove(teacherId, tx);
      await this.auth.revokeAllSessions(userId, tx);
      if (!(await this.enrollments.isEnrolled(userId, tx))) await this.auth.deleteUser(userId, tx);
    });
    this.auth.forgetSession(response);
  }

  /** The teachers keep their records of the student, which lose the link to the user. */
  async deleteStudent({ userId, password, response }: StudentDeletion): Promise<void> {
    if (await this.teachers.findByUserId(userId)) {
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'TEACHER_ACCOUNT',
        'Delete the teacher account instead',
      );
    }
    await this.auth.confirmPassword(userId, password);
    await runInTransaction(this.dataSource, (tx) => this.auth.deleteUser(userId, tx));
    this.auth.forgetSession(response);
  }

  private async retainPayments(teacherId: string, tx: EntityManager): Promise<void> {
    const payments = await this.charges.closeForAccountDeletion(teacherId, tx);
    if (payments.length === 0) return;
    const purgeAfter = retentionEndDate(this.clock.now());
    await tx.insert(
      RetainedCharge,
      payments.map((payment) => ({ ...payment, purgeAfter })),
    );
  }
}

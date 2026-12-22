import { HttpStatus, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { isUniqueViolation, runInTransaction } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { TenantRepository } from '../../common/tenant';
import { AuthService } from '../auth';
import { EmailQueue, inviteText, toShare } from '../notifications';
import { TeachersService } from '../teachers';
import type { AcceptInviteDto } from './dto/accept-invite.dto';
import type { InviteDto, InvitePreviewDto } from './dto/invite.dto';
import { Student } from './entities/student.entity';
import { StudentsService } from './students.service';

export const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

const INVITE_PATH = '/convite/';
const LINK_CONSTRAINT = 'students_teacher_id_user_id_key';

type InviteRequest = { teacherId: string; studentId: string; sendEmail?: boolean };

type InviteEmail = { student: Student; inviteUrl: string };

export type Acceptance = {
  token: string;
  input: AcceptInviteDto;
  sessionUser?: AuthUser;
  response: Response;
};

function invalidInvite(): ProblemException {
  return new ProblemException(HttpStatus.NOT_FOUND, 'INVITE_INVALID', 'Invalid or expired invite');
}

function alreadyLinked(): ProblemException {
  return new ProblemException(
    HttpStatus.CONFLICT,
    'STUDENT_ALREADY_LINKED',
    'This student already has an account',
  );
}

function emailRequired(): ProblemException {
  return new ProblemException(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'STUDENT_EMAIL_REQUIRED',
    'This student has no email to send the invite to',
  );
}

function passwordRequired(): ProblemException {
  return new ProblemException(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Request is invalid', {
    errors: [{ field: 'password', messages: ['password is required to create the account'] }],
  });
}

/** Invite links that connect a `students` row to a user account. */
@Injectable()
export class InvitesService {
  constructor(
    private readonly auth: AuthService,
    private readonly teachers: TeachersService,
    private readonly emails: EmailQueue,
    private readonly config: AppConfig,
    private readonly clock: Clock,
    private readonly dataSource: DataSource,
    private readonly students: StudentsService,
  ) {}

  async create(request: InviteRequest): Promise<InviteDto> {
    const expiresAt = new Date(this.clock.now().getTime() + INVITE_TTL_MS);
    await this.students.assertRosterFitsPlan(request.teacherId);
    // Read before the transaction, so that it takes no second connection while holding the lock.
    const { displayName } = await this.teachers.getById(request.teacherId);
    const { student, inviteUrl } = await runInTransaction(this.dataSource, async (manager) => {
      const issued = await this.issue(request, manager);
      const url = new URL(`${INVITE_PATH}${issued.token}`, this.config.appUrl).toString();
      const email = { student: issued.student, inviteUrl: url };
      if (request.sendEmail) await this.sendByEmail(email, { teacherName: displayName, manager });
      return email;
    });
    const share = toShare(
      inviteText({ studentName: student.name, link: inviteUrl }),
      student.phone,
    );
    return {
      ...{ inviteUrl, expiresAt, googleEnabled: this.config.google !== null },
      ...{ whatsappText: share.text, whatsappUrl: share.whatsappUrl },
    };
  }

  /** Whether the teacher ever invited a student. An account linked to one came from an invite. */
  async hasInvited(teacherId: string): Promise<boolean> {
    const students = new TenantRepository(this.dataSource.getRepository(Student));
    const found = await students.find(teacherId, { select: { id: true, userId: true } });
    if (found.some(({ userId }) => userId)) return true;
    return this.auth.hasInvite(found.map(({ id }) => id));
  }

  async preview(token: string): Promise<InvitePreviewDto> {
    const found = await this.auth.findToken('invite', token);
    if (!found?.studentId) throw invalidInvite();
    const students = this.dataSource.getRepository(Student);
    const student = await students.findOneBy({ id: found.studentId });
    if (!student) throw invalidInvite();
    const { displayName } = await this.teachers.getById(student.teacherId);
    const account = student.email ? await this.auth.findUserByEmail(student.email) : null;
    return {
      teacherName: displayName,
      studentName: student.name,
      email: student.email,
      hasAccount: Boolean(account),
      googleEnabled: this.config.google !== null,
    };
  }

  /** Links the signed-in user, or creates the account the invite stands for and signs it in. */
  async accept({ token, input, sessionUser, response }: Acceptance): Promise<void> {
    const userId = await runInTransaction(this.dataSource, async (manager) => {
      const student = await this.redeem(token, manager);
      const id = sessionUser?.userId ?? (await this.createAccount(student, input, manager));
      await this.link(student, id, manager);
      return id;
    });
    if (!sessionUser) await this.auth.createSessionFor(userId, response);
  }

  /** The same acceptance for a user that another sign-in method already identified. */
  async acceptAs(userId: string, token: string, manager: EntityManager): Promise<void> {
    await this.link(await this.redeem(token, manager), userId, manager);
  }

  private async sendByEmail(
    { student: { email, name }, inviteUrl }: InviteEmail,
    { teacherName, manager }: { teacherName: string; manager: EntityManager },
  ): Promise<void> {
    if (!email) throw emailRequired();
    await this.emails.enqueue(
      { to: email, template: 'invite', data: { name, teacherName, link: inviteUrl } },
      { idempotencyKey: `invite:${randomUUID()}`, tx: manager },
    );
  }

  private async issue({ teacherId, studentId }: InviteRequest, manager: EntityManager) {
    const students = new TenantRepository(manager.getRepository(Student));
    await students.findOneOrFail(teacherId, studentId);
    // Locked, so that two concurrent requests cannot both leave a usable link.
    const [student] = await students.find(teacherId, {
      where: { id: studentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!student) throw invalidInvite();
    if (student.userId) throw alreadyLinked();
    await this.auth.revokeInvites(studentId, manager);
    const subject = { studentId, ttl: INVITE_TTL_MS };
    return { student, token: await this.auth.issueToken('invite', subject, manager) };
  }

  // The student row is locked before the token, the same order as `issue`, to avoid deadlocks.
  private async redeem(token: string, manager: EntityManager): Promise<Student> {
    const found = await this.auth.findToken('invite', token, manager);
    if (!found?.studentId) throw invalidInvite();
    const student = await manager.getRepository(Student).findOne({
      where: { id: found.studentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!student) throw invalidInvite();
    await this.spend(token, manager);
    return student;
  }

  private async spend(token: string, manager: EntityManager): Promise<void> {
    try {
      await this.auth.consumeToken('invite', token, manager);
    } catch (error) {
      if (!(error instanceof ProblemException)) throw error;
      throw invalidInvite();
    }
  }

  private async createAccount(
    { email, name }: Student,
    input: AcceptInviteDto,
    manager: EntityManager,
  ): Promise<string> {
    if (!email) {
      throw new ProblemException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVITE_EMAIL_REQUIRED',
        'This student has no email: sign in with Google, or ask the teacher to add one',
      );
    }
    if (await this.auth.findUserByEmail(email, manager)) {
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'ACCOUNT_EXISTS_LOGIN_REQUIRED',
        'Sign in to this account, then accept the invite',
      );
    }
    const { password } = input;
    if (!password) throw passwordRequired();
    // Left unverified: the teacher holds the link too, so it proves nothing about the mailbox. If
    // the owner of the address signs in with Google, this password and its sessions are dropped.
    const account = { email, password, name: input.name || name };
    return (await this.auth.createUserWithPassword(account, manager)).id;
  }

  private async link(student: Student, userId: string, manager: EntityManager): Promise<void> {
    if (student.userId) throw alreadyLinked();
    try {
      await manager.getRepository(Student).update({ id: student.id }, { userId });
    } catch (error) {
      if (!isUniqueViolation(error, LINK_CONSTRAINT)) throw error;
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'ALREADY_ENROLLED',
        'This account is already another student of this teacher',
      );
    }
  }
}

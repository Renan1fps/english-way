import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { CryptoService } from '../../common/crypto';
import { isUniqueViolation, runInTransaction } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { TenantRepository } from '../../common/tenant';
import { fitsStudentLimit, planErrors, TeachersService } from '../teachers';
import { maskCpf } from './domain/cpf';
import type { CreateStudentDto } from './dto/create-student.dto';
import type { ListStudentsDto } from './dto/list-students.dto';
import type { StudentDto } from './dto/student.dto';
import type { UpdateStudentDto } from './dto/update-student.dto';
import { Student } from './entities/student.entity';
import type { StudentStatus } from './entities/student.entity';

const EMAIL_CONSTRAINT = 'students_teacher_id_email_key';
const LIKE_WILDCARDS = /[\\%_]/g;
/** Who counts against the plan: everyone not archived, paused students included. */
const ON_ROSTER = { status: Not('archived' as const) };

/** What other modules may know about a student. */
export type StudentSummary = {
  id: string;
  teacherId: string;
  userId: string | null;
  name: string;
  email: string | null;
  status: StudentStatus;
};

/** How to reach a student outside the application. */
export type StudentContact = Pick<Student, 'name' | 'email' | 'phone' | 'userId'>;

function toSummary({ id, teacherId, userId, name, email, status }: Student): StudentSummary {
  return { id, teacherId, userId, name, email, status };
}

@Injectable()
export class StudentsService {
  private readonly students: TenantRepository<Student>;

  constructor(
    @InjectRepository(Student) private readonly repository: Repository<Student>,
    private readonly crypto: CryptoService,
    private readonly teachers: TeachersService,
    private readonly dataSource: DataSource,
  ) {
    this.students = new TenantRepository(repository);
  }

  /** Pass `tx` when in a transaction, so that no second connection is taken while holding locks. */
  async getForTeacher(teacherId: string, id: string, tx?: EntityManager): Promise<StudentSummary> {
    const students = tx ? new TenantRepository(tx.getRepository(Student)) : this.students;
    return toSummary(await students.findOneOrFail(teacherId, id));
  }

  async getContact(teacherId: string, id: string): Promise<StudentContact> {
    const { name, email, phone, userId } = await this.students.findOneOrFail(teacherId, id);
    return { name, email, phone, userId };
  }

  /** Who pays, as a payment gateway needs to know them. The tax id comes decrypted. */
  async getPayer(teacherId: string, id: string) {
    const { name, email, taxIdEncrypted } = await this.students.findOneOrFail(teacherId, id);
    const taxId = taxIdEncrypted && this.crypto.decrypt(taxIdEncrypted);
    return { name, email, taxId };
  }

  /** Names by id, for lists that show who each item belongs to. */
  async getNames(teacherId: string, ids: string[]): Promise<Map<string, string>> {
    const found = await this.students.find(teacherId, { where: { id: In(ids) } });
    return new Map(found.map(({ id, name }) => [id, name]));
  }

  /** The user's enrollments, one per teacher. Not scoped by teacher: the user is the owner. */
  async findByUser(userId: string): Promise<StudentSummary[]> {
    // TypeORM drops an empty condition, which would return every student.
    if (!userId) return [];
    const students = await this.repository.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    return students.map(toSummary);
  }

  async list(teacherId: string, { status, q }: ListStudentsDto): Promise<StudentDto[]> {
    const query = this.students.qb(teacherId, 'student').orderBy('student.name', 'ASC');
    if (status) query.andWhere('student.status = :status', { status });
    if (q) {
      const term = `%${q.replace(LIKE_WILDCARDS, '\\$&')}%`;
      query.andWhere('student.name ILIKE :term OR student.email ILIKE :term', { term });
    }
    const students = await query.getMany();
    return students.map((student) => this.toDto(student));
  }

  async get(teacherId: string, id: string): Promise<StudentDto> {
    return this.toDto(await this.students.findOneOrFail(teacherId, id));
  }

  async create(teacherId: string, input: CreateStudentDto): Promise<StudentDto> {
    const columns = {
      email: null,
      phone: null,
      taxIdEncrypted: null,
      cefrLevel: null,
      goals: null,
      ...this.toColumns(input),
    };
    const student = this.repository.create(columns);
    const addsToRoster = input.status !== 'archived';
    return this.toDto(await this.persistWithinLimit(teacherId, student, addsToRoster));
  }

  async update(teacherId: string, id: string, input: UpdateStudentDto): Promise<StudentDto> {
    const student = await this.students.findOneOrFail(teacherId, id);
    const isReactivation = input.status !== undefined && input.status !== 'archived';
    const addsToRoster = student.status === 'archived' && isReactivation;
    Object.assign(student, this.toColumns(input));
    return this.toDto(await this.persistWithinLimit(teacherId, student, addsToRoster));
  }

  /** Refuses an invite from a roster that no longer fits the plan. */
  async assertRosterFitsPlan(teacherId: string): Promise<void> {
    const teacher = await this.teachers.getById(teacherId);
    const active = await this.students.count(teacherId, { where: ON_ROSTER });
    if (!fitsStudentLimit(teacher, active)) throw planErrors.studentLimitReached();
  }

  /** A student who joins the roster must fit the plan; other changes are never refused. */
  private persistWithinLimit(
    teacherId: string,
    student: Student,
    addsToRoster: boolean,
  ): Promise<Student> {
    if (!addsToRoster) return this.persist(teacherId, student, this.students);
    return runInTransaction(this.dataSource, async (tx) => {
      // The teacher's row is held until commit, so that concurrent additions count one by one.
      const holder = await this.teachers.lockSubscriptionState(teacherId, tx);
      const students = new TenantRepository(tx.getRepository(Student));
      const active = await students.count(teacherId, { where: ON_ROSTER });
      if (!holder || !fitsStudentLimit(holder, active + 1)) throw planErrors.studentLimitReached();
      return this.persist(teacherId, student, students);
    });
  }

  private async persist(
    teacherId: string,
    student: Student,
    students: TenantRepository<Student>,
  ): Promise<Student> {
    try {
      return await students.save(teacherId, student);
    } catch (error) {
      if (!isUniqueViolation(error, EMAIL_CONSTRAINT)) throw error;
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'STUDENT_EMAIL_TAKEN',
        'Another student already has this email',
      );
    }
  }

  /** Only the fields that were sent, with the tax id encrypted. */
  private toColumns<T extends UpdateStudentDto>({ taxId, ...fields }: T) {
    const taxIdEncrypted = taxId && this.crypto.encrypt(taxId);
    const columns = { ...fields, taxIdEncrypted: taxId === undefined ? undefined : taxIdEncrypted };
    return Object.fromEntries(
      Object.entries(columns).filter(([, value]) => value !== undefined),
    ) as Partial<Student>;
  }

  private toDto(student: Student): StudentDto {
    const { id, name, email, phone, taxIdEncrypted, cefrLevel, goals, status } = student;
    const taxId = taxIdEncrypted && maskCpf(this.crypto.decrypt(taxIdEncrypted));
    const { createdAt, updatedAt } = student;
    return { id, name, email, phone, taxId, cefrLevel, goals, status, createdAt, updatedAt };
  }
}

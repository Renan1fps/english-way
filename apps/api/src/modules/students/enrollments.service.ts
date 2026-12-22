import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProblemException } from '../../common/errors';
import { TeachersService } from '../teachers';
import type { EnrollmentDto } from './dto/enrollment.dto';
import { Student } from './entities/student.entity';
import type { EnrollmentContext } from './current-enrollment.decorator';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The student's side of a roster: here the signed-in user, not a teacher, owns the rows. */
@Injectable()
export class EnrollmentsService {
  constructor(
    @InjectRepository(Student) private readonly students: Repository<Student>,
    private readonly teachers: TeachersService,
  ) {}

  async list(userId: string): Promise<EnrollmentDto[]> {
    // TypeORM drops an empty condition, which would return every student.
    if (!userId) return [];
    const students = await this.students.find({ where: { userId }, order: { createdAt: 'ASC' } });
    return Promise.all(students.map((student) => this.toDto(student)));
  }

  /** Another user's student behaves exactly like a missing one (404). */
  async resolve(userId: string, studentId: string): Promise<EnrollmentContext> {
    const student =
      userId && UUID_PATTERN.test(studentId)
        ? await this.students.findOneBy({ id: studentId, userId })
        : null;
    if (!student) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    const { teacherId } = student;
    const teacherTimezone = await this.teachers.getTimezone(teacherId);
    return { studentId, teacherId, userId, teacherTimezone };
  }

  private async toDto({ id, teacherId, status, cefrLevel }: Student): Promise<EnrollmentDto> {
    const { displayName, timezone } = await this.teachers.getById(teacherId);
    const teacher = { teacherId, teacherName: displayName, teacherTimezone: timezone };
    return { studentId: id, ...teacher, status, cefrLevel };
  }
}

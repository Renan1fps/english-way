import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Clock } from '../../common/clock';
import { CryptoService } from '../../common/crypto';
import { TeachersService } from '../teachers';
import { ENROLLMENT_QUERIES, TEACHER_QUERIES, USER_QUERIES } from './export-queries';
import type { ExportQueries } from './export-queries';

type Row = Record<string, unknown>;
type Section = Record<string, Row[]>;

type StudentRow = Row & { id: string; tax_id_encrypted: string | null };

const STUDENT_RECORDS = `
  SELECT s.id, t.display_name AS teacher_name, s.name, s.email, s.phone, s.cefr_level, s.goals,
         s.status, s.tax_id_encrypted, s.created_at
  FROM students s JOIN teachers t ON t.id = s.teacher_id
  WHERE s.user_id = $1 ORDER BY s.created_at`;

/** LGPD access and portability: everything about the signed-in user, as JSON. */
@Injectable()
export class AccountExportService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly teachers: TeachersService,
    private readonly crypto: CryptoService,
    private readonly clock: Clock,
  ) {}

  async export(userId: string): Promise<object> {
    const { user: [user] = [], sessions } = await this.run(USER_QUERIES, userId);
    const teacher = await this.teachers.findByUserId(userId);
    return {
      exportedAt: this.clock.now().toISOString(),
      user,
      sessions,
      teacher: teacher && (await this.teacherData(teacher.id)),
      enrollments: await this.enrollments(userId),
    };
  }

  private async teacherData(teacherId: string): Promise<Section> {
    const wrapped = await this.run(TEACHER_QUERIES, teacherId);
    return Object.fromEntries(
      Object.entries(wrapped).map(([name, rows]) => [name, rows.map((item) => item.row as Row)]),
    );
  }

  private async enrollments(userId: string): Promise<Row[]> {
    const records: StudentRow[] = await this.dataSource.query(STUDENT_RECORDS, [userId]);
    const enrollments: Row[] = [];
    for (const { id, tax_id_encrypted: encrypted, ...record } of records) {
      const taxId = encrypted && this.crypto.decrypt(encrypted);
      enrollments.push({ ...record, taxId, ...(await this.run(ENROLLMENT_QUERIES, id)) });
    }
    return enrollments;
  }

  private async run(queries: ExportQueries, id: string): Promise<Section> {
    // Every query is filtered by this id, so an empty one must never reach the database.
    if (!id) throw new Error('An export needs an id');
    const section: Section = {};
    for (const [name, sql] of Object.entries(queries)) {
      section[name] = await this.dataSource.query(sql, [id]);
    }
    return section;
  }
}

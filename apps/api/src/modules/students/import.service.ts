import { HttpStatus, Injectable } from '@nestjs/common';
import { ProblemException } from '../../common/errors';
import { readCsv } from './domain/csv-file';
import type { CsvFile, CsvLine } from './domain/csv-file';
import { hasNameColumn, mapCsvRow } from './domain/csv-row';
import type { ImportedStudent } from './domain/csv-row';
import type { ImportResultDto, ImportRowDto } from './dto/import.dto';
import { StudentsService } from './students.service';

export const IMPORT_MAX_ROWS = 500;

const DUPLICATE_MESSAGE = 'Já existe um aluno com este e-mail';
const LIMIT_MESSAGE = 'O limite de alunos do seu plano foi atingido';

function refusal(code: string, detail: string): ProblemException {
  return new ProblemException(HttpStatus.BAD_REQUEST, code, detail);
}

function readRoster(content: Buffer): CsvFile {
  const file = readCsv(content);
  if (!file) throw refusal('CSV_INVALID', 'The file is not readable CSV');
  if (!hasNameColumn(file.headers)) {
    throw refusal('CSV_MISSING_NAME_COLUMN', 'The header needs a "nome" or "name" column');
  }
  if (file.lines.length > IMPORT_MAX_ROWS) {
    throw refusal('CSV_TOO_MANY_ROWS', `Import at most ${IMPORT_MAX_ROWS} rows at a time`);
  }
  return file;
}

function summarize(rows: ImportRowDto[]): ImportResultDto {
  const count = (status: ImportRowDto['status']) =>
    rows.filter((row) => row.status === status).length;
  return { created: count('created'), skipped: count('skipped'), failed: count('failed'), rows };
}

@Injectable()
export class ImportService {
  constructor(private readonly students: StudentsService) {}

  /** Each row stands alone: a bad one is reported and the others are still created. */
  async importCsv(teacherId: string, content: Buffer): Promise<ImportResultDto> {
    const { headers, lines } = readRoster(content);
    const rows: ImportRowDto[] = [];
    // One at a time, so that a repeated email inside the file is seen as a duplicate.
    for (const line of lines) {
      rows.push(await this.importRow(teacherId, headers, line));
    }
    return summarize(rows);
  }

  private async importRow(
    teacherId: string,
    headers: string[],
    { row, cells }: CsvLine,
  ): Promise<ImportRowDto> {
    const result = mapCsvRow(headers, cells);
    if (!result.ok) return { row, status: 'failed', errors: result.errors };
    return this.createStudent(teacherId, row, result.student);
  }

  private async createStudent(
    teacherId: string,
    row: number,
    student: ImportedStudent,
  ): Promise<ImportRowDto> {
    try {
      const { id } = await this.students.create(teacherId, student);
      return { row, status: 'created', studentId: id };
    } catch (error) {
      const code = error instanceof ProblemException ? error.code : null;
      if (code === 'STUDENT_EMAIL_TAKEN') {
        return { row, status: 'skipped', errors: [DUPLICATE_MESSAGE] };
      }
      // The rows before the limit stay, and each one after it says why it did not.
      if (code !== 'STUDENT_LIMIT_REACHED') throw error;
      return { row, status: 'failed', errors: [LIMIT_MESSAGE] };
    }
  }
}

import { Injectable } from '@nestjs/common';
import { StudentsService } from '../students';
import { countDays, instantsOf } from './domain/date-range';
import type { LessonDto, ListLessonsDto } from './dto/lesson.dto';
import { lessonErrors } from './lesson.errors';
import { toLessonDto } from './lesson.mapper';
import type { LessonSummary } from './lesson.mapper';
import { LessonsService } from './lessons.service';

const MAX_RANGE_DAYS = 62;

/** Lessons with the student's name, as the teacher's screens show them. */
@Injectable()
export class LessonViewsService {
  constructor(
    private readonly lessons: LessonsService,
    private readonly students: StudentsService,
  ) {}

  async list(
    teacher: { teacherId: string; timezone: string },
    { from, to, studentId }: ListLessonsDto,
  ): Promise<LessonDto[]> {
    const range = { from, until: to };
    const days = countDays(range);
    if (days < 1 || days > MAX_RANGE_DAYS) {
      throw lessonErrors.invalid(
        'to',
        `to must be from 0 to ${MAX_RANGE_DAYS - 1} days after from`,
      );
    }
    const { startsAt, endsAt } = instantsOf(range, teacher.timezone);
    const filter = { from: startsAt, to: endsAt, studentId };
    return this.withNames(teacher.teacherId, await this.lessons.list(teacher.teacherId, filter));
  }

  async one(teacherId: string, lesson: LessonSummary): Promise<LessonDto> {
    const [view] = await this.withNames(teacherId, [lesson]);
    return view!;
  }

  private async withNames(teacherId: string, lessons: LessonSummary[]): Promise<LessonDto[]> {
    const names = await this.students.getNames(
      teacherId,
      lessons.map((lesson) => lesson.studentId),
    );
    return lessons.map((lesson) => toLessonDto(lesson, names.get(lesson.studentId)!));
  }
}

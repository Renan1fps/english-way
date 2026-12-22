import { PartialType } from '@nestjs/swagger';
import { CreateStudentDto } from './create-student.dto';

// Keeps `null` under validation, so that `name: null` is rejected; the clearable fields opt in
// to null on their own.
export class UpdateStudentDto extends PartialType(CreateStudentDto, {
  skipNullProperties: false,
}) {}

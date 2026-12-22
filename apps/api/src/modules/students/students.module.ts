import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeachersModule } from '../teachers';
import { LevelHistory } from './entities/level-history.entity';
import { Student } from './entities/student.entity';
import { LevelsService } from './levels.service';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({
  imports: [TypeOrmModule.forFeature([Student, LevelHistory]), TeachersModule],
  controllers: [StudentsController],
  providers: [StudentsService, LevelsService],
  exports: [StudentsService],
})
export class StudentsModule {}

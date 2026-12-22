import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SchedulingModule } from '../scheduling';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { Material } from './entities/material.entity';
import { MaterialsController } from './materials.controller';
import { MaterialsService } from './materials.service';
import { PurgeTeacherFilesJob } from './purge-teacher-files.job';
import { StudentMaterialsController } from './student-materials.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Material]), TeachersModule, StudentsModule, SchedulingModule],
  controllers: [MaterialsController, StudentMaterialsController],
  providers: [MaterialsService, PurgeTeacherFilesJob],
  exports: [MaterialsService],
})
export class MaterialsModule {}

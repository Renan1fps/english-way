import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth';
import { Teacher } from './entities/teacher.entity';
import { TeacherAccess } from './teacher-access';
import { TeacherAuthIntegration } from './teacher-auth-integration';
import { TeachersController } from './teachers.controller';
import { TeachersService } from './teachers.service';

@Module({
  imports: [TypeOrmModule.forFeature([Teacher]), AuthModule],
  controllers: [TeachersController],
  providers: [TeachersService, TeacherAccess, TeacherAuthIntegration],
  exports: [TeachersService, TeacherAccess],
})
export class TeachersModule {}

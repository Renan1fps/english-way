import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { isUniqueViolation } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { JobsService } from '../../common/jobs';
import { PRESIGNED_URL_TTL_SECONDS, StorageService } from '../../common/storage';
import { TenantRepository } from '../../common/tenant';
import { LessonsService } from '../scheduling';
import { StudentsService } from '../students';
import { isAllowedFile, MAX_FILE_SIZE_BYTES } from './domain/file-rules';
import {
  buildStorageKey,
  filenameOf,
  isTeacherKey,
  teacherFilesPrefix,
} from './domain/storage-key';
import type { CreateMaterialDto } from './dto/create-material.dto';
import type { ListMaterialsDto } from './dto/list-materials.dto';
import { toMaterialDto, toStudentMaterialDto } from './dto/material.dto';
import type { MaterialDto, StudentMaterialDto } from './dto/material.dto';
import type { CreateUploadUrlDto, UploadUrlDto } from './dto/upload-url.dto';
import { Material } from './entities/material.entity';
import { PURGE_TEACHER_FILES_JOB } from './purge-teacher-files.job';

const STORAGE_KEY_CONSTRAINT = 'materials_storage_key_key';

export type StudentScope = { teacherId: string; studentId: string };

type Source = Pick<Material, 'storageKey' | 'url' | 'mime' | 'sizeBytes'>;

function badRequest(code: string, detail: string): ProblemException {
  return new ProblemException(HttpStatus.BAD_REQUEST, code, detail);
}

@Injectable()
export class MaterialsService {
  private readonly materials: TenantRepository<Material>;

  constructor(
    @InjectRepository(Material) private readonly repository: Repository<Material>,
    private readonly students: StudentsService,
    private readonly storage: StorageService,
    private readonly lessons: LessonsService,
    private readonly jobs: JobsService,
    private readonly clock: Clock,
  ) {
    this.materials = new TenantRepository(repository);
  }

  async createUploadUrl(teacherId: string, input: CreateUploadUrlDto): Promise<UploadUrlDto> {
    const { filename, mime, size } = input;
    if (!isAllowedFile({ filename, mime })) {
      throw badRequest('FILE_TYPE_NOT_ALLOWED', 'This type of file is not allowed');
    }
    const storageKey = buildStorageKey({ teacherId, uploadId: randomUUID(), filename });
    const upload = await this.storage.presignPut({ key: storageKey, mime, sizeBytes: size });
    return { ...upload, storageKey };
  }

  async create(teacherId: string, input: CreateMaterialDto): Promise<MaterialDto> {
    const { kind, title, lessonId = null } = input;
    const studentId = await this.resolveStudent(teacherId, input);
    const source = await this.resolveSource(teacherId, input);
    const material = this.repository.create({ kind, title, studentId, lessonId, ...source });
    return toMaterialDto(await this.persist(teacherId, material));
  }

  async list(teacherId: string, { studentId, lessonId }: ListMaterialsDto): Promise<MaterialDto[]> {
    if (studentId) await this.students.getForTeacher(teacherId, studentId);
    const materials = await this.materials.find(teacherId, {
      // TypeORM ignores the filters that are undefined.
      where: { studentId, lessonId },
      order: { createdAt: 'DESC' },
    });
    return materials.map(toMaterialDto);
  }

  async listForStudent({ teacherId, studentId }: StudentScope): Promise<StudentMaterialDto[]> {
    const materials = await this.materials.find(teacherId, {
      where: { studentId, status: 'ready' },
      order: { createdAt: 'DESC' },
    });
    return materials.map(toStudentMaterialDto);
  }

  /** The object goes first: if the storage fails, the row stays and the call can be retried. */
  async remove(teacherId: string, id: string): Promise<void> {
    const { storageKey } = await this.materials.findOneOrFail(teacherId, id);
    if (storageKey) await this.storage.delete(storageKey);
    await this.materials.delete(teacherId, id);
  }

  /**
   * Deletes a teacher's files now, and once more when the upload URLs already handed out have
   * expired, because they can still put an object until then.
   */
  async purgeTeacherFiles(teacherId: string): Promise<void> {
    await this.storage.deletePrefix(teacherFilesPrefix(teacherId));
    const startAfter = new Date(this.clock.now().getTime() + PRESIGNED_URL_TTL_SECONDS * 1000);
    await this.jobs.enqueue(PURGE_TEACHER_FILES_JOB, { teacherId }, { startAfter });
  }

  async downloadUrl(teacherId: string, id: string): Promise<string> {
    return this.urlOf(await this.materials.findOneOrFail(teacherId, id));
  }

  async downloadUrlForStudent({ teacherId, studentId }: StudentScope, id: string): Promise<string> {
    const material = await this.materials.findOneOrFail(teacherId, id);
    if (material.studentId !== studentId || material.status !== 'ready') {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    return this.urlOf(material);
  }

  private async urlOf({ kind, storageKey, url }: Material): Promise<string> {
    if (kind === 'link') return url!;
    return this.storage.presignGet(storageKey!, filenameOf(storageKey!));
  }

  /** A lesson's material belongs to the lesson's student. */
  private async resolveStudent(
    teacherId: string,
    { studentId, lessonId }: CreateMaterialDto,
  ): Promise<string | null> {
    if (studentId) await this.students.getForTeacher(teacherId, studentId);
    if (!lessonId) return studentId ?? null;
    const lesson = await this.lessons.getForTeacher(teacherId, lessonId);
    if (studentId && studentId !== lesson.studentId) {
      throw badRequest('LESSON_STUDENT_MISMATCH', 'The lesson is of another student');
    }
    return lesson.studentId;
  }

  private async resolveSource(teacherId: string, input: CreateMaterialDto): Promise<Source> {
    const { kind, storageKey, url } = input;
    if (kind === 'link') {
      if (!url || storageKey) throw badRequest('VALIDATION_FAILED', 'A link takes only a url');
      return { url, storageKey: null, mime: null, sizeBytes: null };
    }
    if (!storageKey || url) throw badRequest('VALIDATION_FAILED', 'A file takes only a storageKey');
    return { storageKey, url: null, ...(await this.inspectUpload(teacherId, storageKey)) };
  }

  /** What the storage says about the uploaded object, which must respect the upload limits. */
  private async inspectUpload(teacherId: string, key: string) {
    const object = isTeacherKey(key, teacherId) ? await this.storage.head(key) : null;
    const isValid =
      object &&
      object.sizeBytes <= MAX_FILE_SIZE_BYTES &&
      isAllowedFile({ filename: filenameOf(key), mime: object.mime });
    if (!isValid) throw badRequest('UPLOAD_NOT_FOUND', 'No valid upload under this storageKey');
    return object;
  }

  private async persist(teacherId: string, material: Material): Promise<Material> {
    try {
      return await this.materials.save(teacherId, material);
    } catch (error) {
      if (!isUniqueViolation(error, STORAGE_KEY_CONSTRAINT)) throw error;
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'UPLOAD_ALREADY_USED',
        'This upload already belongs to a material',
      );
    }
  }
}

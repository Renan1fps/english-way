import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { ProblemException } from '../../common/errors';
import { TenantRepository } from '../../common/tenant';
import { StudentsService } from '../students';
import { explainPolicy } from './domain/explain-policy';
import { defaultPolicy } from './domain/makeup';
import { resolvePolicy } from './domain/policy';
import type { Policy, PolicyOverride } from './domain/policy';
import { PolicyInvalidError } from './domain/policy-invalid.error';
import type { DefaultPolicyDto, StudentPolicyDto } from './dto/policy-response.dto';
import { PolicyRecord } from './entities/policy-record.entity';
import { toColumns, toOverride } from './policy-columns';

type StudentRef = { teacherId: string; studentId: string };

function resolve(defaults: Policy, override?: PolicyOverride): Policy {
  try {
    return resolvePolicy(defaults, override);
  } catch (error) {
    if (!(error instanceof PolicyInvalidError)) throw error;
    throw new ProblemException(HttpStatus.BAD_REQUEST, 'POLICY_INVALID', error.message);
  }
}

@Injectable()
export class PoliciesService {
  private readonly policies: TenantRepository<PolicyRecord>;

  constructor(
    @InjectRepository(PolicyRecord) repository: Repository<PolicyRecord>,
    private readonly students: StudentsService,
  ) {
    this.policies = new TenantRepository(repository);
  }

  async getDefault(teacherId: string): Promise<DefaultPolicyDto> {
    const [record] = await this.policies.find(teacherId, { where: { studentId: IsNull() } });
    const policy = this.toDefaults(record);
    return { ...policy, isConfigured: Boolean(record), explanations: explainPolicy(policy) };
  }

  async saveDefault(teacherId: string, policy: Policy): Promise<DefaultPolicyDto> {
    await this.write(teacherId, null, resolve(policy));
    return this.getDefault(teacherId);
  }

  /** What applies to the student: the teacher's default with the student's override on top. */
  async getEffective(teacherId: string, studentId: string, tx?: EntityManager): Promise<Policy> {
    return (await this.getForStudent({ teacherId, studentId }, tx)).effective;
  }

  async getForStudent(
    { teacherId, studentId }: StudentRef,
    tx?: EntityManager,
  ): Promise<StudentPolicyDto> {
    await this.students.getForTeacher(teacherId, studentId, tx);
    const policies = tx ? new TenantRepository(tx.getRepository(PolicyRecord)) : this.policies;
    const records = await policies.find(teacherId, {
      where: [{ studentId: IsNull() }, { studentId }],
    });
    const defaults = this.toDefaults(records.find((record) => record.studentId === null));
    const own = records.find((record) => record.studentId !== null);
    const override = own ? toOverride(own) : null;
    const effective = resolve(defaults, override ?? undefined);
    return { override, effective, explanations: explainPolicy(effective) };
  }

  /** Replaces the student's override: a field that was not sent goes back to the default. */
  async saveOverride(ref: StudentRef, override: PolicyOverride): Promise<StudentPolicyDto> {
    await this.students.getForTeacher(ref.teacherId, ref.studentId);
    await this.write(ref.teacherId, ref.studentId, override);
    return this.getForStudent(ref);
  }

  async removeOverride({ teacherId, studentId }: StudentRef): Promise<void> {
    await this.students.getForTeacher(teacherId, studentId);
    const [record] = await this.policies.find(teacherId, { where: { studentId } });
    if (record) await this.policies.delete(teacherId, record.id);
  }

  private write(teacherId: string, studentId: string | null, values: PolicyOverride) {
    return this.policies.upsert(teacherId, { studentId, ...toColumns(values) }, ['studentId']);
  }

  private toDefaults(record: PolicyRecord | undefined): Policy {
    if (!record) return defaultPolicy();
    // On the default row a null pack expiry is a value, whatever the flag says.
    const { packCreditExpiryDays } = record;
    return resolve(defaultPolicy(), { ...toOverride(record), packCreditExpiryDays });
  }
}

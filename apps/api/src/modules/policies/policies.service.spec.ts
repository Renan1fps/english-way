import { mock } from 'jest-mock-extended';
import type { Repository } from 'typeorm';
import type { StudentsService } from '../students';
import type { PolicyRecord } from './entities/policy-record.entity';
import { PoliciesService } from './policies.service';

const TEACHER_ID = '11111111-1111-4111-8111-111111111111';

describe('PoliciesService', () => {
  test('Não deve devolver uma política que quebra as regras do domínio', async () => {
    const repository = mock<Repository<PolicyRecord>>();
    repository.find.mockResolvedValue([{ makeupsPerMonth: -1 } as PolicyRecord]);
    const service = new PoliciesService(repository, mock<StudentsService>());
    await expect(service.getDefault(TEACHER_ID)).rejects.toMatchObject({
      status: 400,
      code: 'POLICY_INVALID',
    });
  });
});

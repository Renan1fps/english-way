import type { DataSource, DeepPartial } from 'typeorm';
import { Contract } from '../../src/modules/contracts/entities/contract.entity';

type Owner = { teacherId: string; studentId: string };

/** A monthly contract of R$ 400,00 due on day 20, unless overridden. */
export async function createContract(
  dataSource: DataSource,
  overrides: DeepPartial<Contract> & Owner,
) {
  const repository = dataSource.getRepository(Contract);
  return repository.save(
    repository.create({
      type: 'monthly',
      priceCents: 40000,
      billingDay: 20,
      startsOn: '2027-01-01',
      // Explicit, because the database would use the real date and the tests freeze another.
      createdAt: new Date('2027-01-02T12:00:00Z'),
      ...overrides,
    }),
  );
}

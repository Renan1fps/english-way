# Test factories

One file per entity, named `<entity>.factory.ts`, added by the task that creates the entity. A
factory persists a valid row with sensible defaults and lets the test override what it cares about:

```ts
export function createStudent(dataSource: DataSource, overrides: Partial<Student> = {}) {
  const repository = dataSource.getRepository(Student);
  return repository.save(repository.create({ name: 'Marina Duarte', ...overrides }));
}
```

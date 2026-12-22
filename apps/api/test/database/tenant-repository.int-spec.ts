import { Column, DataSource, Entity, Repository, Unique } from 'typeorm';
import { BaseEntity, runInTransaction } from '../../src/common/db';
import { TenantRepository } from '../../src/common/tenant';
import { buildDataSourceOptions } from '../../src/database/data-source';
import { truncateAll } from '../utils';

@Entity('tenant_notes')
@Unique(['teacherId', 'title'])
class TenantNote extends BaseEntity {
  @Column('uuid')
  teacherId!: string;

  @Column('text')
  title!: string;
}

const TEACHER = '11111111-1111-4111-8111-111111111111';
const OTHER_TEACHER = '22222222-2222-4222-8222-222222222222';
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const NOT_FOUND = expect.objectContaining({ code: 'NOT_FOUND', status: 404 });

describe('TenantRepository', () => {
  let dataSource: DataSource;
  let rows: Repository<TenantNote>;
  let notes: TenantRepository<TenantNote>;
  let own: TenantNote;
  let foreign: TenantNote;

  beforeAll(async () => {
    const options = buildDataSourceOptions(process.env.DATABASE_URL);
    dataSource = await new DataSource({ ...options, entities: [TenantNote] }).initialize();
    await dataSource.query(`
      CREATE TABLE tenant_notes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        teacher_id uuid NOT NULL,
        title text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (teacher_id, title)
      )
    `);
    rows = dataSource.getRepository(TenantNote);
    notes = new TenantRepository(rows);
  });

  beforeEach(async () => {
    await truncateAll();
    own = await rows.save({ teacherId: TEACHER, title: 'own' });
    foreign = await rows.save({ teacherId: OTHER_TEACHER, title: 'foreign' });
  });

  afterAll(async () => {
    await dataSource.query('DROP TABLE IF EXISTS tenant_notes');
    await dataSource.destroy();
  });

  const titles = (found: TenantNote[]) => found.map((note) => note.title).sort();

  test.each([
    ['sem filtro', undefined],
    ['com o teacherId de outro professor', { where: { teacherId: OTHER_TEACHER } }],
    ['com condições alternativas', { where: [{ title: 'foreign' }, { title: 'own' }] }],
    ['com uma lista de condições vazia', { where: [] }],
  ])('Deve listar apenas as próprias linhas %s', async (_case, options) => {
    expect(titles(await notes.find(TEACHER, options))).toEqual(['own']);
  });

  test('Deve encontrar a própria linha', async () => {
    await expect(notes.findOneOrFail(TEACHER, own.id)).resolves.toMatchObject({ title: 'own' });
  });

  test.each([
    ['de outro professor', () => foreign.id],
    ['inexistente', () => MISSING_ID],
    ['com id malformado', () => 'abc'],
  ])('Não deve encontrar uma linha %s', async (_case, id) => {
    await expect(notes.findOneOrFail(TEACHER, id())).rejects.toEqual(NOT_FOUND);
  });

  test('Deve salvar uma linha nova no professor informado', async () => {
    const saved = await notes.save(TEACHER, { title: 'new' });
    expect(saved.teacherId).toBe(TEACHER);
    await expect(rows.findOneBy({ id: saved.id })).resolves.toMatchObject({ teacherId: TEACHER });
  });

  test('Deve atualizar a própria linha', async () => {
    await notes.save(TEACHER, { id: own.id, title: 'renamed' });
    await expect(rows.findOneBy({ id: own.id })).resolves.toMatchObject({ title: 'renamed' });
  });

  test.each([
    ['de outro professor', () => ({ id: foreign.id, title: 'stolen' })],
    ['marcada para outro professor', () => ({ teacherId: OTHER_TEACHER, title: 'planted' })],
  ])('Não deve salvar uma linha %s', async (_case, entity) => {
    await expect(notes.save(TEACHER, entity())).rejects.toEqual(NOT_FOUND);
    expect(titles(await rows.findBy({ teacherId: OTHER_TEACHER }))).toEqual(['foreign']);
    await expect(rows.count()).resolves.toBe(2);
  });

  test('Deve inserir e depois sobrescrever a própria linha pela chave única', async () => {
    await notes.upsert(TEACHER, { title: 'foreign' }, ['title']);
    await notes.upsert(TEACHER, { title: 'foreign' }, ['title']);
    expect(titles(await notes.find(TEACHER))).toEqual(['foreign', 'own']);
    await expect(rows.findOneBy({ id: foreign.id })).resolves.toEqual(foreign);
  });

  test('Deve apagar a própria linha', async () => {
    await notes.delete(TEACHER, own.id);
    await expect(rows.findOneBy({ id: own.id })).resolves.toBeNull();
  });

  test('Não deve apagar a linha de outro professor', async () => {
    await expect(notes.delete(TEACHER, foreign.id)).rejects.toEqual(NOT_FOUND);
    await expect(rows.count()).resolves.toBe(2);
  });

  test('Deve filtrar o query builder pelo professor', async () => {
    const query = notes.qb(TEACHER, 'note').andWhere('note.title = :title', { title: 'foreign' });
    await expect(query.getMany()).resolves.toEqual([]);
  });

  test('Não deve deixar um OR escapar do professor, nem em uma cópia da consulta', async () => {
    const query = notes
      .qb(TEACHER, 'note')
      .clone()
      .andWhere('note.title = :a OR note.title = :b', { a: 'own', b: 'foreign' });
    const [found, total] = await query.take(10).getManyAndCount();
    expect(titles(found)).toEqual(['own']);
    expect(total).toBe(1);
  });

  test('Não deve trazer a linha de outro professor pelo id no query builder', async () => {
    const query = notes.qb(TEACHER, 'note').andWhereInIds([foreign.id, own.id]);
    expect(titles(await query.getMany())).toEqual(['own']);
  });

  test.each(['where', 'orWhere', 'update', 'delete', 'softDelete', 'restore', 'insert'] as const)(
    'Não deve permitir %s() no query builder do professor',
    (method) => {
      const query = notes.qb(TEACHER, 'note') as unknown as Record<string, () => void>;
      expect(() => query[method]?.()).toThrow('andWhere()');
    },
  );

  test.each([
    ['find', () => notes.find('')],
    ['findOneOrFail', () => notes.findOneOrFail(undefined as unknown as string, own.id)],
    ['save', () => notes.save('', { title: 'orphan' })],
    ['delete', () => notes.delete('', own.id)],
    ['upsert', () => notes.upsert('', { title: 'orphan' }, ['title'])],
    ['qb', async () => notes.qb('', 'note')],
  ])('Não deve executar %s sem um teacherId', async (_method, call) => {
    await expect(call()).rejects.toThrow('requires a teacherId');
    await expect(rows.count()).resolves.toBe(2);
  });

  test('Deve confirmar as escritas de uma transação concluída', async () => {
    await runInTransaction(dataSource, async (manager) => {
      const scoped = new TenantRepository(manager.getRepository(TenantNote));
      await scoped.save(TEACHER, { title: 'committed' });
    });
    expect(titles(await notes.find(TEACHER))).toEqual(['committed', 'own']);
  });

  test('Não deve manter as escritas de uma transação que falhou', async () => {
    const work = runInTransaction(dataSource, async (manager) => {
      await manager.getRepository(TenantNote).save({ teacherId: TEACHER, title: 'discarded' });
      throw new Error('boom');
    });
    await expect(work).rejects.toThrow('boom');
    expect(titles(await notes.find(TEACHER))).toEqual(['own']);
  });
});

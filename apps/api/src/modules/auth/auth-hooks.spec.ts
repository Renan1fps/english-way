import { mock } from 'jest-mock-extended';
import type { EntityManager } from 'typeorm';
import { AuthHooks } from './auth-hooks';
import type { InviteAcceptor, MeContributor, UserRegisteredHandler } from './auth-hooks';

const user = { id: 'user-1', email: 'ana@example.com', name: 'Ana', emailVerified: false };

test('Deve ser um no-op sem nenhum módulo registrado', async () => {
  const hooks = new AuthHooks();
  await expect(hooks.userRegistered(user, mock<EntityManager>())).resolves.toBeUndefined();
  expect(await hooks.contributeToMe(user.id)).toEqual({});
});

test('Deve avisar quem se registrou, com o mesmo gerenciador de transação', async () => {
  const hooks = new AuthHooks();
  const handler = mock<UserRegisteredHandler>();
  const manager = mock<EntityManager>();
  hooks.onUserRegistered(handler);
  await hooks.userRegistered(user, manager);
  expect(handler.handle).toHaveBeenCalledWith(user, manager);
});

test('Deve entregar o convite a quem o aceita, e ignorá-lo sem ninguém registrado', async () => {
  const hooks = new AuthHooks();
  const manager = mock<EntityManager>();
  await expect(hooks.acceptInvite(user.id, 'invite-token', manager)).resolves.toBeUndefined();
  const acceptor = mock<InviteAcceptor>();
  hooks.setInviteAcceptor(acceptor);
  await hooks.acceptInvite(user.id, 'invite-token', manager);
  expect(acceptor.accept).toHaveBeenCalledWith(user.id, 'invite-token', manager);
});

test('Deve juntar as partes de cada contribuinte do /auth/me', async () => {
  const hooks = new AuthHooks();
  const teacher = mock<MeContributor>();
  teacher.contribute.mockResolvedValue({ teacher: { id: 'teacher-1' } });
  const student = mock<MeContributor>();
  student.contribute.mockResolvedValue({ enrollments: [{ studentId: 'student-1' }] });
  hooks.addMeContributor(teacher);
  hooks.addMeContributor(student);
  expect(await hooks.contributeToMe(user.id)).toEqual({
    teacher: { id: 'teacher-1' },
    enrollments: [{ studentId: 'student-1' }],
  });
});

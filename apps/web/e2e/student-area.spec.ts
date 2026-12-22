import { expect, test, type APIRequestContext } from '@playwright/test';

const DAY_MS = 24 * 60 * 60 * 1000;
const PASSWORD = 'senha-segura-123';

async function send(teacher: APIRequestContext, path: string, data: object, method = 'POST') {
  const response = await teacher.fetch(`/api/v1${path}`, { method, data });
  expect(response.ok(), `${method} ${path}: ${response.status()}`).toBeTruthy();
  return response.json();
}

// A teacher with open hours every day, a student and a lesson five days from now.
async function inviteStudent(teacher: APIRequestContext): Promise<string> {
  const stamp = Date.now();
  const account = { name: 'Marina Duarte', email: `prof-${stamp}@example.com` };
  await send(teacher, '/auth/register', { ...account, password: PASSWORD });
  const windows = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    ...{ weekday, startTime: '08:00', endTime: '20:00' },
  }));
  await send(teacher, '/teacher/availability', { windows }, 'PUT');
  const student = await send(teacher, '/teacher/students', {
    name: 'João Silva',
    email: `aluno-${stamp}@example.com`,
  });
  await send(teacher, '/teacher/lessons', {
    studentId: student.id,
    startsAt: new Date(stamp + 5 * DAY_MS).toISOString(),
    durationMin: 60,
  });
  const invite = await send(teacher, `/teacher/students/${student.id}/invite`, {});
  return new URL(invite.inviteUrl).pathname;
}

test('Deve aceitar o convite, cancelar a aula e marcar a reposição', async ({ page, request }) => {
  const invitePath = await inviteStudent(request);

  await page.goto(invitePath);
  await page.getByLabel('Criar senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar senha e entrar' }).click();

  await expect(page).toHaveURL(/\/aluno\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'Próxima aula' })).toBeVisible();

  await page.getByRole('link', { name: 'Detalhes e cancelamento' }).click();
  await page.getByRole('button', { name: 'Cancelar aula' }).click();
  await expect(page.getByRole('dialog')).toContainText('pode contar como dada');
  await page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await expect(page.getByRole('status')).toContainText('você ganhou 1 reposição');

  await page.getByRole('link', { name: 'Marcar reposição' }).click();
  await page.getByRole('list', { name: 'Horários livres' }).getByRole('button').last().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar reposição' }).click();

  await expect(page.getByRole('status')).toContainText('Reposição marcada');
});

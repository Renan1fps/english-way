import { readFile } from 'node:fs/promises';
import { expect, PASSWORD, signUp, test } from './fixtures';

test('Deve baixar os dados e excluir a conta do professor', async ({ page }) => {
  const email = await signUp(page, 'exclusao');
  await page.goto('/app/configuracoes');

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Baixar meus dados' }).click();
  const file = await (await download).path();
  expect(JSON.parse(await readFile(file, 'utf8')).user.email).toBe(email);

  await page.getByRole('button', { name: 'Excluir conta' }).click();
  await page.getByLabel('Sua senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Excluir minha conta' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/app');
  await expect(page).toHaveURL(/\/entrar/);
});

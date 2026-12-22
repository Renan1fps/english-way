import { expect, test } from '@playwright/test';

test('Deve cadastrar o professor e mostrar os primeiros passos', async ({ page }) => {
  const email = `professor-${Date.now()}@example.com`;
  await page.goto('/cadastro');
  await page.getByLabel('Nome').fill('Professora Exemplo');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('senha-segura-123');

  await page.getByRole('button', { name: 'Criar conta' }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('heading', { name: 'Primeiros passos' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Importar alunos' })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('teste grátis');
});

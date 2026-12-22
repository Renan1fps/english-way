import { expect, test } from '@playwright/test';
import { DateTime } from 'luxon';

// New teachers are in this timezone until they choose another.
const ZONE = 'America/Sao_Paulo';

test('Deve criar um contrato mensal, ver as aulas na agenda e registrar uma', async ({ page }) => {
  // A lesson can be logged from 2 hours before it starts, so the weekly slot is one hour ahead.
  const slot = DateTime.now().setZone(ZONE).plus({ hours: 1 });
  await page.goto('/cadastro');
  await page.getByLabel('Nome').fill('Professora Exemplo');
  await page.getByLabel('E-mail').fill(`agenda-${Date.now()}@example.com`);
  await page.getByLabel('Senha').fill('senha-segura-123');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto('/app/alunos');
  await page.getByRole('button', { name: 'Novo aluno' }).click();
  await page.getByRole('textbox', { name: 'Nome' }).fill('Marina Alves');
  await page.getByRole('button', { name: 'Salvar aluno' }).click();
  await page.getByRole('link', { name: /Marina Alves/ }).click();
  await page.getByRole('tab', { name: 'Contratos' }).click();

  await page.getByRole('button', { name: 'Novo contrato' }).click();
  const next = page.getByRole('button', { name: 'Continuar' });
  await next.click();
  await page.getByLabel('Valor por mês (R$)').fill('400,00');
  await next.click();
  await page.getByLabel('Dia da semana').selectOption(String(slot.weekday));
  await page.getByLabel('Início').fill(slot.toFormat('HH:mm'));
  await next.click();
  await next.click();
  await next.click();
  await page.getByRole('button', { name: 'Criar contrato' }).click();
  await expect(page.getByRole('group', { name: 'Mensalidade' })).toBeVisible();

  // The worker creates the lessons of the fixed slot.
  await page.goto(`/app?semana=${slot.toISODate()}`);
  const lesson = page.getByRole('link', { name: `${slot.toFormat('HH:mm')} Marina Alves` });
  await expect(async () => {
    await page.reload();
    await expect(lesson).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 45_000 });
  await lesson.click();
  await page.getByRole('link', { name: 'Registrar aula' }).click();

  await expect(page.getByLabel('Tópico da aula')).toBeFocused();
  await page.keyboard.type('Viagens');
  await page.getByLabel('Palavra ou expressão').fill('boarding pass');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+Enter');

  await expect(page.getByText('Aula salva')).toBeVisible();
  // Saving goes back to the lesson.
  await expect(page).toHaveURL(/\/app\/aulas\/[^/?]+\?dia=/);
  await expect(page.getByRole('button', { name: 'Enviar resumo no WhatsApp' })).toBeVisible();
  await page.goto(page.url().replace(/\?.*/, '') + `/registro?dia=${slot.toISODate()}`);
  await expect(page.getByLabel('Tópico da aula')).toHaveValue('Viagens');
  await expect(page.getByRole('list', { name: 'Vocabulário' })).toContainText('boarding pass');
});

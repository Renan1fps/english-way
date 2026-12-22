import { expect, signUp, test } from './fixtures';
import { DateTime } from 'luxon';

// New teachers are in this timezone until they choose another.
const ZONE = 'America/Sao_Paulo';

test('Deve importar alunos, definir a política, contratar, registrar e compartilhar', async ({
  page,
  context,
}) => {
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'whatsapp' }));
  // A lesson can be logged from 2 hours before it starts, so the weekly slot is one hour ahead.
  const slot = DateTime.now().setZone(ZONE).plus({ hours: 1 });
  await signUp(page, 'agenda');

  await page.goto('/app/alunos/importar');
  await page.getByLabel('Planilha em CSV').setInputFiles({
    name: 'alunos.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('nome,telefone\nMarina Alves,11999990000\nRafael Souza,\n'),
  });
  await page.getByRole('button', { name: 'Importar alunos' }).click();
  await expect(page.getByRole('status')).toContainText('2 criados');

  await page.goto('/app/configuracoes/politica');
  for (let step = 1; step < 5; step += 1) {
    await page.getByRole('button', { name: 'Continuar' }).click();
  }
  await page.getByRole('button', { name: 'Salvar política' }).click();
  await expect(page.getByRole('heading', { name: 'Política salva' })).toBeVisible();

  await page.goto('/app/alunos');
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
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Enviar resumo no WhatsApp' }).click();
  const chat = await popup;
  await expect(chat).toHaveURL(/wa\.me\/5511999990000\?text=/);
  await chat.close();
  await page.goto(page.url().replace(/\?.*/, '') + `/registro?dia=${slot.toISODate()}`);
  await expect(page.getByLabel('Tópico da aula')).toHaveValue('Viagens');
  await expect(page.getByRole('list', { name: 'Vocabulário' })).toContainText('boarding pass');
});

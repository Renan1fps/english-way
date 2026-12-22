import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';

// Uploads need the API to have file storage (docker compose --profile storage).

async function signUpWithStudent(page: Page) {
  await page.goto('/cadastro');
  await page.getByLabel('Nome').fill('Professora Exemplo');
  await page.getByLabel('E-mail').fill(`dinheiro-${Date.now()}@example.com`);
  await page.getByLabel('Senha').fill('senha-segura-123');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto('/app/alunos');
  await page.getByRole('button', { name: 'Novo aluno' }).click();
  await page.getByRole('textbox', { name: 'Nome' }).fill('Marina Alves');
  await page.getByRole('button', { name: 'Salvar aluno' }).click();
  await expect(page.getByRole('link', { name: /Marina Alves/ })).toBeVisible();
}

test('Deve cobrar, compartilhar, receber e guardar materiais', async ({ page, context }) => {
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'whatsapp' }));
  await signUpWithStudent(page);

  await page.goto('/app/cobrancas');
  await page.getByRole('button', { name: 'Nova cobrança' }).click();
  await page.getByLabel('Aluno', { exact: true }).last().selectOption({ label: 'Marina Alves' });
  await page.getByLabel('Valor (R$)').fill('125000');
  await page.getByLabel('Descrição').fill('Material do semestre');
  await page.getByRole('button', { name: 'Criar cobrança' }).click();
  const pending = page.getByRole('list', { name: 'Pendentes' });
  await expect(pending).toContainText('1.250,00');

  const popup = page.waitForEvent('popup');
  await pending.getByRole('button', { name: 'Enviar no WhatsApp' }).click();
  await expect(await popup).toHaveURL(/wa\.me.*text=/);

  await pending.getByRole('button', { name: 'Marcar como pago' }).click();
  await page.getByRole('button', { name: 'Confirmar pagamento' }).click();
  await page.getByRole('tab', { name: 'Pagas' }).click();
  await expect(page.getByRole('list', { name: 'Pagas' })).toContainText('Material do semestre');

  await page.getByRole('link', { name: 'Marina Alves' }).click();
  await expect(page.getByText('Em dia')).toBeVisible();

  await page.getByRole('tab', { name: 'Materiais' }).click();
  await page.getByRole('button', { name: 'Enviar arquivo' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Arquivo').setInputFiles({
    name: 'phrasal-verbs.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 teste'),
  });
  await sheet.getByRole('button', { name: 'Enviar arquivo' }).click();
  const materials = page.getByRole('list', { name: 'Materiais' });
  await expect(materials).toContainText('phrasal-verbs');
  await materials.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('button', { name: 'Excluir material' }).click();
  await expect(page.getByText('Os arquivos e links que você compartilhar')).toBeVisible();
});

test('Deve abrir as configurações de agenda e assinatura', async ({ page }) => {
  await signUpWithStudent(page);

  await page.goto('/app/configuracoes');
  await page.getByRole('link', { name: /Google Agenda/ }).click();
  await expect(page.getByRole('link', { name: 'Conectar Google Agenda' })).toBeVisible();

  await page.goto('/app/configuracoes?calendar=erro');
  await expect(page).toHaveURL(/google-agenda\?calendar=erro$/);
  await expect(page.getByText('Não foi possível conectar')).toBeVisible();

  await page.goto('/app/configuracoes');
  await expect(page.getByRole('link', { name: /Pagamentos/ })).toBeHidden();

  await page.goto('/app/assinatura');
  await expect(page.getByText(/de teste, até/)).toBeVisible();
  await expect(page.getByText('O pagamento ainda não está disponível.')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Plano Início' })).toContainText('Até 5 alunos');
});

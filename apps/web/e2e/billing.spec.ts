import { DateTime } from 'luxon';
import { expect, runJob, send, signUp, test } from './fixtures';

const ZONE = 'America/Sao_Paulo';

test('Deve gerar a mensalidade e marcá-la como paga por fora', async ({ page }) => {
  await signUp(page, 'mensalidade');
  const student = await send(page.request, '/teacher/students', { name: 'Marina Alves' });
  const today = DateTime.now().setZone(ZONE);
  await send(page.request, `/teacher/students/${student.id}/contracts`, {
    type: 'monthly',
    priceCents: 45000,
    billingDay: Math.min(today.day, 28),
    startsOn: today.toISODate(),
    collectionMode: 'offline',
    slots: [{ weekday: 1, start: '09:00', durationMin: 60 }],
  });

  await runJob(page.request, 'charges.generate');

  await page.goto('/app/cobrancas');
  const pending = page.getByRole('list', { name: 'Pendentes' });
  await expect(pending).toContainText('450,00');
  await pending.getByRole('button', { name: 'Marcar como pago' }).click();
  await page.getByRole('button', { name: 'Confirmar pagamento' }).click();
  await page.getByRole('tab', { name: 'Pagas' }).click();
  await expect(page.getByRole('list', { name: 'Pagas' })).toContainText('450,00');
});

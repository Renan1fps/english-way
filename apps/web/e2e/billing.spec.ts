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

test('Deve marcar a cobrança como paga quando o gateway avisa', async ({ page }) => {
  const email = await signUp(page, 'gateway');
  await send(page.request, '/teacher/payments/account', { taxId: '52998224725' });
  const student = await send(page.request, '/teacher/students', {
    name: 'Rafael Souza',
    email: `pagador-${email}`,
    taxId: '11144477735',
  });
  const charge = await send(page.request, '/teacher/charges', {
    studentId: student.id,
    amountCents: 12000,
    dueOn: DateTime.now().setZone(ZONE).plus({ days: 3 }).toISODate(),
    description: 'Aula avulsa',
    collectionMode: 'platform',
  });
  // The worker creates the charge at the gateway. Paying before that is lost, and a second
  // payment of the same charge is ignored as a redelivery.
  await expect(async () => {
    const open = await send(page.request, '/teacher/charges?status=pending');
    const links = open.charges.map((item: { paymentUrl: string | null }) => item.paymentUrl);
    expect(links).toContainEqual(expect.stringContaining(charge.id));
  }).toPass({ timeout: 45_000 });
  const pay = `/api/v1/dev/fake-gateway/charges/fake_ch_${charge.id}/pay`;
  expect((await page.request.post(pay)).status()).toBe(204);
  await expect(async () => {
    const paid = await send(page.request, '/teacher/charges?status=paid');
    expect(paid.charges.map((item: { id: string }) => item.id)).toContain(charge.id);
  }).toPass({ timeout: 45_000 });

  await page.goto('/app/cobrancas');
  await page.getByRole('tab', { name: 'Pagas' }).click();
  await expect(page.getByRole('list', { name: 'Pagas' })).toContainText('Aula avulsa');
});

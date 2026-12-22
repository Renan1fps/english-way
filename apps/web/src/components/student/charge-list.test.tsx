import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Charge } from '@/lib/student';
import { openCharges } from '@/lib/student';
import { ChargeList } from './charge-list';

const charge = (id: string, changes: Partial<Charge>): Charge => ({
  id,
  amountCents: 125_000,
  dueOn: '2027-01-10',
  periodStart: null,
  periodEnd: null,
  description: `Cobrança ${id}`,
  status: 'pending',
  kind: 'one_off',
  paidAt: null,
  paymentUrl: 'https://pay.example.com/x',
  pixCopyPaste: '000201pix',
  ...changes,
});

const rowOf = (description: string) => screen.getByText(description).closest('li')!;

test('Deve mostrar como pagar só o que está em aberto, com as canceladas na lista', () => {
  const charges = [
    charge('aberta', { status: 'overdue' }),
    charge('paga', { status: 'paid', paidAt: '2027-01-09T12:00:00Z' }),
    charge('cancelada', { status: 'canceled' }),
  ];

  render(<ChargeList charges={charges} timeZone="America/Sao_Paulo" label="Cobranças" />);

  expect(rowOf('Cobrança aberta')).toHaveTextContent('Atrasada');
  expect(within(rowOf('Cobrança aberta')).getByRole('link', { name: 'Pagar' })).toBeInTheDocument();
  expect(rowOf('Cobrança paga')).toHaveTextContent('Paga em 09/01/2027');
  expect(rowOf('Cobrança cancelada')).toHaveTextContent('Cancelada');
  for (const settled of ['Cobrança paga', 'Cobrança cancelada']) {
    expect(within(rowOf(settled)).queryByRole('link')).not.toBeInTheDocument();
    expect(within(rowOf(settled)).queryByRole('button')).not.toBeInTheDocument();
  }
});

test('Deve ordenar o que falta pagar pelo vencimento', () => {
  const charges = [
    charge('depois', { dueOn: '2027-03-10' }),
    charge('paga', { status: 'paid', dueOn: '2026-12-10' }),
    charge('antes', { dueOn: '2027-02-10', status: 'overdue' }),
  ];

  expect(openCharges(charges).map(({ id }) => id)).toEqual(['antes', 'depois']);
});

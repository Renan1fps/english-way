import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Charge } from '@/lib/student';
import { AmountDueCard } from './amount-due-card';

const CHARGE: Charge = {
  id: 'c1',
  amountCents: 125_000,
  dueOn: '2027-01-10',
  periodStart: null,
  periodEnd: null,
  description: 'Mensalidade',
  status: 'overdue',
  kind: 'monthly',
  paidAt: null,
  paymentUrl: 'https://pay.example.com/x',
  pixCopyPaste: null,
};

const renderCard = (amountCents: number, charge?: Charge) =>
  render(
    <AmountDueCard
      studentId="s1"
      amountCents={amountCents}
      charge={charge}
      timeZone="America/Sao_Paulo"
    />,
  );

test('Deve mostrar o valor, o vencimento, o atraso e o link de pagamento', () => {
  renderCard(125_000, CHARGE);

  const card = screen.getByRole('region', { name: 'A pagar' });
  expect(card).toHaveTextContent('R$ 1.250,00');
  expect(card).toHaveTextContent('10/01/2027');
  expect(card).toHaveTextContent('Atrasada');
  expect(screen.getByRole('link', { name: 'Pagar' })).toHaveAttribute('href', CHARGE.paymentUrl);
});

test('Deve levar aos pagamentos quando não há link', () => {
  renderCard(125_000, { ...CHARGE, paymentUrl: null });

  expect(screen.getByRole('link', { name: 'Ver como pagar' })).toHaveAttribute(
    'href',
    '/aluno/s1/pagamentos',
  );
});

test('Não deve mostrar o cartão sem nada a pagar', () => {
  renderCard(0);

  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

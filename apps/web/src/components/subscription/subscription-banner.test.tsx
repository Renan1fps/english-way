import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { toApiError } from '@/lib/api/errors';
import { renderWithQuery } from '@/test/render';
import { SubscriptionBanner } from './subscription-banner';

// Stands in for any screen whose write the API refuses.
function RefusedWrite({ code }: { code: string }) {
  const write = useMutation({ mutationFn: () => Promise.reject(toApiError(402, { code })) });
  return <button onClick={() => write.mutate()}>Salvar</button>;
}

describe('Aviso de assinatura', () => {
  test.each([
    ['canceled', 'não consegue alterar nada'],
    ['past_due', 'está atrasado'],
  ] as const)('Deve avisar quando a assinatura está %s', (status, message) => {
    renderWithQuery(<SubscriptionBanner status={status} />);

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('link', { name: 'Ver assinatura' })).toHaveAttribute(
      'href',
      '/app/assinatura',
    );
  });

  test.each(['active', 'trialing'] as const)('Não deve avisar quem está %s', (status) => {
    renderWithQuery(<SubscriptionBanner status={status} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('Deve passar a avisar quando a API recusa uma alteração com 402', async () => {
    renderWithQuery(
      <>
        <SubscriptionBanner status="active" />
        <RefusedWrite code="SUBSCRIPTION_REQUIRED" />
      </>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('não consegue alterar nada');
  });
});

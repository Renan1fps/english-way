import { useQueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Providers } from './providers';

function Consumer() {
  return <p>{useQueryClient() ? 'cache disponível' : ''}</p>;
}

test('Deve entregar o cache do TanStack Query aos componentes', () => {
  render(
    <Providers>
      <Consumer />
    </Providers>,
  );
  expect(screen.getByText('cache disponível')).toBeInTheDocument();
});

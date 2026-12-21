import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import ErrorPage from './error';
import NotFound from './not-found';

test('Deve oferecer o caminho de volta numa página que não existe', () => {
  render(<NotFound />);
  expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/');
});

test('Deve registrar o erro e deixar tentar de novo', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const retry = vi.fn();
  const error = new Error('falha ao carregar');
  render(<ErrorPage error={error} retry={retry} />);
  await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
  expect(retry).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledWith(error);
  log.mockRestore();
});

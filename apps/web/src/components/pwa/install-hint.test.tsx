import * as React from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchInstallOffer } from '@/lib/pwa';
import { InstallHint } from './install-hint';

let stop: () => void;
const title = () => screen.queryByRole('heading', { name: 'Deixe a área do aluno à mão' });

beforeEach(() => {
  stop = watchInstallOffer();
  localStorage.clear();
});

afterEach(() => {
  act(() => void window.dispatchEvent(new Event('appinstalled')));
  stop();
  vi.restoreAllMocks();
});

function offerInstall() {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = Object.assign(new Event('beforeinstallprompt'), { prompt });
  act(() => void window.dispatchEvent(event));
  return prompt;
}

test('Não deve aparecer sem oferta de instalação', () => {
  render(<InstallHint />);
  expect(title()).not.toBeInTheDocument();
});

test('Deve instalar quando o navegador oferece', async () => {
  render(<InstallHint />);
  const prompt = offerInstall();

  await userEvent.click(screen.getByRole('button', { name: 'Instalar aplicativo' }));

  expect(prompt).toHaveBeenCalledOnce();
});

test('Deve ensinar o caminho no iPhone e lembrar quando fechada', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone)');
  const view = render(<InstallHint />);
  expect(screen.getByText('Adicionar à Tela de Início')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Fechar a dica' }));
  view.unmount();
  render(<InstallHint />);

  expect(title()).not.toBeInTheDocument();
});

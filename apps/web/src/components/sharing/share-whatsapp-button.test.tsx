import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { ShareWhatsAppButton } from './share-whatsapp-button';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET } }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }));

const SHARE = { text: 'Olá! Sua cobrança vence amanhã.', whatsappUrl: 'https://wa.me/55?text=oi' };

const send = () => userEvent.click(screen.getByRole('button', { name: 'Enviar no WhatsApp' }));

describe('Compartilhar no WhatsApp', () => {
  const chat = { opener: window, location: { href: '' }, close: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    chat.location.href = '';
    mocks.GET.mockResolvedValue(apiResult(SHARE));
  });
  afterEach(() => vi.restoreAllMocks());

  test('Deve buscar a mensagem e abrir o WhatsApp na janela do clique', async () => {
    vi.spyOn(window, 'open').mockReturnValue(chat as unknown as Window);
    renderWithQuery(<ShareWhatsAppButton kind="charge" id="c1" />);

    await send();

    await vi.waitFor(() => expect(chat.location.href).toBe(SHARE.whatsappUrl));
    expect(chat.opener).toBeNull();
    expect(mocks.GET).toHaveBeenCalledWith('/teacher/share/charge/{chargeId}', {
      params: { path: { chargeId: 'c1' } },
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('Deve oferecer o texto para copiar quando a janela é bloqueada', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'open').mockReturnValue(null);
    renderWithQuery(<ShareWhatsAppButton kind="charge" id="c1" />);
    await user.click(screen.getByRole('button', { name: 'Enviar no WhatsApp' }));

    await user.click(await screen.findByRole('button', { name: 'Copiar texto' }));

    expect(await navigator.clipboard.readText()).toBe(SHARE.text);
    expect(screen.getByLabelText('Mensagem')).toHaveValue(SHARE.text);
    expect(screen.getByRole('link', { name: 'Abrir WhatsApp' })).toHaveAttribute(
      'href',
      SHARE.whatsappUrl,
    );
  });

  test('Não deve deixar a janela em branco quando a mensagem é recusada', async () => {
    vi.spyOn(window, 'open').mockReturnValue(chat as unknown as Window);
    mocks.GET.mockResolvedValue(apiResult({ code: 'LESSON_LOG_NOT_FOUND' }, 404));
    renderWithQuery(<ShareWhatsAppButton kind="charge" id="c1" />);

    await send();

    await vi.waitFor(() => expect(chat.close).toHaveBeenCalled());
    expect(mocks.error).toHaveBeenCalledWith('Registre a aula antes de enviar o resumo.');
  });
});

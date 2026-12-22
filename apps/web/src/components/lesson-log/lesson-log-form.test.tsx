import { QueryClient } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { LessonLog } from '@/lib/lesson-log';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { LessonLogForm } from './lesson-log-form';

const mocks = vi.hoisted(() => ({ PUT: vi.fn(), toast: vi.fn(), warning: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { PUT: mocks.PUT } }));
vi.mock('sonner', () => ({
  toast: { success: mocks.toast, warning: mocks.warning, error: mocks.toast },
}));

const onSaved = vi.fn();

function renderForm(saved: LessonLog | null = null) {
  return renderWithQuery(<LessonLogForm lessonId="l1" saved={saved} onSaved={onSaved} />);
}

const word = () => screen.getByRole('textbox', { name: 'Palavra ou expressão' });
const sentBody = () => mocks.PUT.mock.calls[0]![1].body;

describe('Registro da aula', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.PUT.mockResolvedValue(apiResult({ warnings: [] }));
  });

  test('Deve começar com o foco no tópico', () => {
    renderForm();

    expect(screen.getByRole('textbox', { name: 'Tópico da aula' })).toHaveFocus();
  });

  test('Deve adicionar palavras com Enter, voltar o foco e remover pelo teclado', async () => {
    renderForm();

    await userEvent.type(word(), 'deadline{Enter}');
    await userEvent.type(screen.getByRole('textbox', { name: /Tradução/ }), 'x');
    await userEvent.clear(screen.getByRole('textbox', { name: /Tradução/ }));
    await userEvent.type(word(), 'on track');
    await userEvent.type(screen.getByRole('textbox', { name: /Tradução/ }), 'em dia{Enter}');

    expect(word()).toHaveFocus();
    expect(word()).toHaveValue('');
    const list = within(screen.getByRole('list', { name: 'Vocabulário' }));
    expect(list.getAllByRole('listitem')).toHaveLength(2);
    list.getByRole('button', { name: 'Remover deadline' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(list.getAllByRole('listitem')).toHaveLength(1);
    expect(mocks.PUT).not.toHaveBeenCalled();
  });

  test('Deve salvar com Ctrl+Enter, com cada item compartilhado ou privado', async () => {
    renderForm();
    await userEvent.keyboard('Travel{Enter}');
    await userEvent.type(word(), 'gate{Enter}');

    await userEvent.click(screen.getByRole('switch', { name: 'Compartilhar gate com o aluno' }));
    await userEvent.click(
      screen.getByRole('switch', { name: 'Compartilhar a lição de casa com o aluno' }),
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'O que o aluno disse' }), 'I has');
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Como corrigir' }),
      'I have{Control>}{Enter}{/Control}',
    );

    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(sentBody()).toEqual({
      topic: 'Travel',
      homework: null,
      homeworkShared: false,
      notesShared: null,
      notesPrivate: null,
      items: [
        { kind: 'vocabulary', content: 'gate', correction: null, shared: false },
        // Typed and not added yet: saving keeps it.
        { kind: 'error', content: 'I has', correction: 'I have', shared: true },
      ],
    });
    expect(window.localStorage.getItem('th:log-draft:l1')).toBeNull();
    expect(JSON.parse(window.localStorage.getItem('th:log-metrics')!)).toEqual([
      { lessonId: 'l1', milliseconds: expect.any(Number) },
    ]);
  });

  test('Deve recuperar o rascunho digitado e permitir descartá-lo', async () => {
    const first = renderForm();
    await userEvent.keyboard('Phrasal verbs');
    await userEvent.type(word(), 'give up{Enter}');
    first.unmount();

    renderForm();

    expect(screen.getByRole('textbox', { name: 'Tópico da aula' })).toHaveValue('Phrasal verbs');
    expect(screen.getByRole('list', { name: 'Vocabulário' })).toHaveTextContent('give up');
    await userEvent.click(screen.getByRole('button', { name: 'Descartar rascunho' }));
    expect(screen.getByRole('textbox', { name: 'Tópico da aula' })).toHaveValue('');
  });

  test('Deve manter o rascunho e mostrar o erro quando a API recusa', async () => {
    mocks.PUT.mockResolvedValue(apiResult({ code: 'LESSON_NOT_LOGGABLE' }, 409));
    renderForm();
    await userEvent.keyboard('Travel');

    await userEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('2 horas antes');
    expect(window.localStorage.getItem('th:log-draft:l1')).toContain('Travel');
    expect(onSaved).not.toHaveBeenCalled();
  });

  test('Deve avisar quando o pacote não tem créditos e atualizar o status da aula', async () => {
    mocks.PUT.mockResolvedValue(apiResult({ warnings: ['NO_CREDITS'] }));
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    renderForm();
    await userEvent.keyboard('Travel');

    await userEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));

    await vi.waitFor(() => expect(mocks.warning).toHaveBeenCalled());
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('não tem créditos'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['lessons'] });
  });

  test('Deve mostrar o registro salvo e reenviar os itens que a tela não edita', async () => {
    renderForm({
      lessonId: 'l1',
      topic: 'Food',
      homework: null,
      homeworkShared: true,
      notesShared: null,
      notesPrivate: 'revisar',
      updatedAt: '2027-01-12T13:00:00Z',
      items: [{ id: 'i1', kind: 'topic', content: 'menu', correction: null, shared: true }],
    });

    expect(screen.getByRole('textbox', { name: 'Notas privadas' })).toHaveValue('revisar');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));

    await vi.waitFor(() => expect(mocks.PUT).toHaveBeenCalled());
    expect(sentBody().items).toEqual([
      { kind: 'topic', content: 'menu', correction: null, shared: true },
    ]);
  });
});

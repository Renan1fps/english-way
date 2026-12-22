import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Landing } from './landing';

let intersect: (isIntersecting: boolean) => void;

class FakeObserver {
  static instances: FakeObserver[] = [];
  disconnect = vi.fn();
  target?: Element;
  constructor(private callback: IntersectionObserverCallback) {
    FakeObserver.instances.push(this);
  }
  observe(target: Element) {
    this.target = target;
  }
  report(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

function preferMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches }));
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  FakeObserver.instances = [];
  intersect = (isIntersecting) =>
    act(() => {
      const rules = FakeObserver.instances.find(({ target }) => target?.id === 'regras');
      rules?.report(isIntersecting);
    });
}

const rules = () => within(screen.getByRole('region', { name: 'As regras são suas.' }));
const notice = () => rules().getByRole('button', { name: /^Antecedência:/ });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Página inicial', () => {
  test('Deve mostrar o título e as seções na ordem do DESIGN.md', () => {
    render(<Landing />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Você dá a aula. O resto fica em ordem.',
    );
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Seu dia, já organizado.',
      'As regras são suas.',
      'O aluno vê que está evoluindo.',
      'Um preço por mês. Zero comissão.',
      'Comece pela próxima aula.',
    ]);
  });

  test('Deve levar cada chamada ao cadastro e "Entrar" à tela de acesso', () => {
    render(<Landing />);

    const signUps = screen.getAllByRole('link', { name: 'Testar grátis' });

    expect(signUps).toHaveLength(5);
    signUps.forEach((link) => expect(link).toHaveAttribute('href', '/cadastro'));
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar');
  });

  test.each([
    ['Início', 'R$ 29,90'],
    ['Profissional', 'R$ 49,90'],
    ['Sem limite', 'R$ 89,90'],
  ])('Deve publicar o preço do plano %s', (name, price) => {
    render(<Landing />);

    const plan = screen.getByRole('heading', { name }).closest('article');

    expect(plan).toHaveTextContent(`${price}/mês`);
  });

  test.each([
    ['Início', 'Até 5 alunos'],
    ['Profissional', 'Até 30 alunos'],
    ['Sem limite', 'Alunos ilimitados'],
  ])('Deve publicar o limite de alunos do plano %s', (name, limit) => {
    render(<Landing />);

    const plan = screen.getByRole('heading', { name }).closest('article');

    expect(plan).toHaveTextContent(limit);
  });

  test('Não deve prometer remarcação pelo aluno nem pagamento que não existe', () => {
    const { container } = render(<Landing />);
    const text = container.textContent;
    const student = screen.getByRole('figure', { name: /área do aluno/ });

    expect(student).toHaveTextContent('Cancelar aula');
    expect(student).not.toHaveTextContent('Remarcar');
    expect(text).not.toMatch(/cartão|quando você oferecer|Suporte prioritário/);
    expect(screen.queryByRole('button', { name: 'Pagar' })).not.toBeInTheDocument();
  });

  test('Não deve expor como controles os botões desenhados nos exemplos', () => {
    render(<Landing />);

    const controls = screen.queryAllByRole('button', {
      name: /Abrir aula|WhatsApp|Registrar aula|Cancelar aula/,
    });

    expect(controls).toHaveLength(0);
    expect(screen.getByRole('img', { name: /Exemplo da tela do professor/ })).toBeInTheDocument();
  });

  test('Deve trocar o valor da regra tocada', async () => {
    render(<Landing />);

    await userEvent.click(notice());
    await userEvent.click(rules().getByRole('button', { name: /conta como dada/ }));

    expect(notice()).toHaveTextContent('12 horas');
    expect(rules().getByRole('button', { name: /não conta como dada/ })).toBeInTheDocument();
  });
});

describe('Animações da página inicial', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));

  test('Deve passar o primeiro valor três vezes quando as regras aparecem', () => {
    preferMotion(true);
    render(<Landing />);
    const seen: string[] = [];

    intersect(true);
    [1200, 1400, 1400].forEach((delay) => {
      act(() => vi.advanceTimersByTime(delay));
      seen.push(notice().textContent);
    });

    expect(seen).toEqual([
      'Antecedência: 12 horas',
      'Antecedência: 48 horas',
      'Antecedência: 24 horas',
    ]);
  });

  test('Deve parar de vez quando o visitante toca num valor', async () => {
    preferMotion(true);
    render(<Landing />);
    intersect(true);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.click(rules().getByRole('button', { name: /^Validade:/ }));
    act(() => vi.advanceTimersByTime(10_000));

    expect(notice()).toHaveTextContent('24 horas');
  });

  test('Deve deixar a cena no estado final para quem pediu menos movimento', () => {
    preferMotion(false);
    const { container } = render(<Landing />);

    act(() => vi.advanceTimersByTime(10_000));

    expect(FakeObserver.instances).toHaveLength(0);
    expect(container.querySelectorAll('[data-reveal="static"]')).toHaveLength(3);
    expect(notice()).toHaveTextContent('24 horas');
    expect(screen.getByText('32:14')).toBeInTheDocument();
  });

  test('Deve esconder a cena abaixo da dobra e tocá-la quando ela aparece', () => {
    preferMotion(true);
    render(<Landing />);
    const section = screen.getByRole('region', { name: 'Seu dia, já organizado.' });
    const panel = FakeObserver.instances.find(({ target }) => target === section)!;

    act(() => panel.report(false));
    expect(section).toHaveAttribute('data-reveal', 'waiting');

    act(() => panel.report(true));
    expect(section).toHaveAttribute('data-reveal', 'in');
    expect(panel.disconnect).toHaveBeenCalled();
  });
});
